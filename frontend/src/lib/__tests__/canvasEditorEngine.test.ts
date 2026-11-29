import {
  BUILTIN_ELECTRONIC_COMPONENTS,
  getPlacedPinWorldPosition,
} from '../electronicComponentsCatalog';
import type { CircuitWire, ElectronicComponentDef, PlacedComponent } from '../electronicComponentsCatalog';
import { EXAMPLE_SCHEMATICS } from '../../data/exampleSchematics';
import {
  LOGICAL_BOARD_H,
  LOGICAL_BOARD_W,
  buildManhattanWirePath,
  canConnectPins,
  clientToCanvasCoords,
  computeFocalZoomPan,
  copySelectionToClipboard,
  createHistoryState,
  deleteSelection,
  distancePointToSegment,
  findNearestPin,
  findNearestWireHit,
  findWireJunctionDots,
  moveSelectedComponents,
  pasteClipboard,
  pushHistorySnapshot,
  redoHistory,
  resolveInitialCanvasState,
  rotateSelectedComponents,
  selectEntitiesInMarquee,
  solveCircuitDcNodes,
  splitWireWithJunctionNode,
  undoHistory,
} from '../canvasEditorEngine';
import { detectDirectPowerGndShort, evaluateLessonPractice } from '../lessonPracticeCatalog';

// Mini harness determinista compatible con tsconfig browser y ejecución directa en Node.js
function assertEqual<T>(actual: T, expected: T, msg?: string): void {
  if (actual !== expected) {
    throw new Error(`${msg ? `${msg}: ` : ''}esperado ${JSON.stringify(expected)}, recibido ${JSON.stringify(actual)}`);
  }
}

function assertDeepEqual(actual: unknown, expected: unknown, msg?: string): void {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) {
    throw new Error(`${msg ? `${msg}: ` : ''}esperado ${b}, recibido ${a}`);
  }
}

function assertOk(condition: unknown, msg?: string): asserts condition {
  if (!condition) {
    throw new Error(msg || 'Aserción fallida');
  }
}

const catalogMap = new Map<string, ElectronicComponentDef>(
  BUILTIN_ELECTRONIC_COMPONENTS.map((c) => [c.id, c]),
);

function buildSampleCircuit(): { components: PlacedComponent[]; wires: CircuitWire[] } {
  const components: PlacedComponent[] = [
    {
      instanceId: 'psu_1',
      defId: 'source_dc',
      label: 'V1',
      x: 100,
      y: 120,
      rotation: 0,
      params: { voltageV: 5 },
    },
    {
      instanceId: 'r_1',
      defId: 'passive_resistor',
      label: 'R1',
      x: 300,
      y: 120,
      rotation: 0,
      params: { resistanceOhm: 330 },
    },
    {
      instanceId: 'led_1',
      defId: 'disp_led_green',
      label: 'LED1',
      x: 500,
      y: 120,
      rotation: 0,
      params: { color: '#22C55E', vf: 2.2 },
    },
    {
      instanceId: 'gnd_1',
      defId: 'source_gnd',
      label: 'GND1',
      x: 680,
      y: 220,
      rotation: 0,
      params: { voltageV: 0 },
    },
  ];

  const wires: CircuitWire[] = [
    { id: 'w1', fromCompId: 'psu_1', fromPinId: 'VOUT', toCompId: 'r_1', toPinId: 'P1', color: '#EF4444' },
    { id: 'w2', fromCompId: 'r_1', fromPinId: 'P2', toCompId: 'led_1', toPinId: 'A', color: '#F59E0B' },
    { id: 'w3', fromCompId: 'led_1', fromPinId: 'K', toCompId: 'gnd_1', toPinId: 'GND', color: '#1E293B' },
  ];

  return { components, wires };
}

const SUITE: Array<{ name: string; fn: () => void }> = [
  {
    name: 'Test 1 — Inicio limpio automático al entrar a /simulator y restauración de autoguardado en mode=practice',
    fn: () => {
      // Navegación normal a /simulator sin parámetros -> lienzo completamente limpio
      const cleanDefault = resolveInitialCanvasState({
        modeParam: null,
        lessonIdParam: null,
      });
      assertEqual(cleanDefault.components.length, 0, 'Debe iniciar con 0 componentes');
      assertEqual(cleanDefault.wires.length, 0, 'Debe iniciar con 0 cables');

      // Navegación a /simulator?mode=schematic -> también limpio
      const cleanSchematic = resolveInitialCanvasState({
        modeParam: 'schematic',
        lessonIdParam: null,
      });
      assertEqual(cleanSchematic.components.length, 0);
      assertEqual(cleanSchematic.wires.length, 0);

      // Navegación desde lección (mode=practice & lessonId) con autoguardado previo -> restaura circuito
      const saved = buildSampleCircuit();
      const restored = resolveInitialCanvasState({
        modeParam: 'practice',
        lessonIdParam: 'eb-1',
        savedPracticeLesson: saved,
      });
      assertEqual(restored.components.length, 4);
      assertEqual(restored.wires.length, 3);

      // Primera vez en mode=practice (sin autoguardado) -> limpio
      const firstPractice = resolveInitialCanvasState({
        modeParam: 'practice',
        lessonIdParam: 'eb-2',
        savedPracticeLesson: null,
      });
      assertEqual(firstPractice.components.length, 0);
    },
  },
  {
    name: 'Test 2 — Galería "Abrir Esquema": valida TODOS los ejemplos (Analógico, Digital, PIC, AVR, 8051, STM32, ESP8266, ESP32) sin pines huérfanos ni cortos',
    fn: () => {
      assertOk(EXAMPLE_SCHEMATICS.length >= 10, 'Debe haber al menos 10 esquemas de referencia');

      const requiredFamilies = [
        'ex_analog_battery_divider',
        'ex_analog_lm741_amp',
        'ex_analog_ne555_led',
        'ex_digital_gates_probe',
        'ex_digital_cd4017_7seg',
        'ex_mcu_pic16f877a',
        'ex_mcu_avr_atmega328p',
        'ex_mcu_8051_at89c51',
        'ex_iot_stm32_bluepill',
        'ex_iot_esp8266_a0',
        'ex_iot_esp32_oled',
      ];
      for (const reqId of requiredFamilies) {
        assertOk(
          EXAMPLE_SCHEMATICS.some((e) => e.id === reqId),
          `Debe existir el ejemplo ${reqId}`,
        );
      }

      for (const ex of EXAMPLE_SCHEMATICS) {
        const compMap = new Map(ex.components.map((c) => [c.instanceId, c]));
        assertOk(ex.components.length >= 4, `${ex.id} debe tener componentes`);
        assertOk(ex.wires.length >= 4, `${ex.id} debe tener cables`);

        // Validar que todos los componentes existen en el catálogo
        for (const c of ex.components) {
          const def = catalogMap.get(c.defId);
          assertOk(def, `Componente desconocido "${c.defId}" en ejemplo ${ex.id}`);
        }

        // Validar que TODOS los cables apuntan a componentes y pines válidos (0 pines huérfanos)
        for (const w of ex.wires) {
          const c1 = compMap.get(w.fromCompId);
          const c2 = compMap.get(w.toCompId);
          assertOk(c1, `Cable ${w.id} en ${ex.id} apunta a componente origen inexistente ${w.fromCompId}`);
          assertOk(c2, `Cable ${w.id} en ${ex.id} apunta a componente destino inexistente ${w.toCompId}`);
          const d1 = catalogMap.get(c1.defId)!;
          const d2 = catalogMap.get(c2.defId)!;
          assertOk(
            d1.pins.some((p) => p.id === w.fromPinId),
            `Pin origen inválido ${w.fromPinId} en ${c1.defId} (${ex.id})`,
          );
          assertOk(
            d2.pins.some((p) => p.id === w.toPinId),
            `Pin destino inválido ${w.toPinId} en ${c2.defId} (${ex.id})`,
          );
        }

        // Ningún ejemplo debe tener cortocircuito directo VCC-GND
        assertEqual(
          detectDirectPowerGndShort(ex.components, ex.wires, catalogMap),
          false,
          `El ejemplo ${ex.id} NO debe tener cortocircuito VCC-GND`,
        );
      }

      // Verificar valores eléctricos exactos del ejemplo Divisor 9V con Nodos y Testers en paralelo
      const exDiv = EXAMPLE_SCHEMATICS.find((e) => e.id === 'ex_analog_battery_divider')!;
      const voltages = solveCircuitDcNodes(exDiv.components, exDiv.wires, catalogMap, true);
      const batDiff = (voltages['dmm_bat:POS'] ?? 0) - (voltages['dmm_bat:COM'] ?? 0);
      const midDiff = (voltages['dmm_mid:POS'] ?? 0) - (voltages['dmm_mid:COM'] ?? 0);
      assertEqual(Number(batDiff.toFixed(2)), 9.0, 'Tester en paralelo a Batería 9V debe medir 9.00 V');
      assertEqual(Number(midDiff.toFixed(2)), 4.5, 'Tester en nodo central del divisor 1kΩ/1kΩ debe medir 4.50 V');
    },
  },
  {
    name: 'Test 3 — Conexión múltiple en mismo pin + Auto-Nodo en cable existente + Medición 9.00V en paralelo con Tester',
    fn: () => {
      // Escenario real reportado por el usuario:
      // Batería 9V conectada a Resistencia 1kΩ + Resistencia 1kΩ + GND, y luego conectar Tester en paralelo pinchando sobre cables y pines compartidos
      let components: PlacedComponent[] = [
        { instanceId: 'bat1', defId: 'source_battery', label: 'BAT1', x: 80, y: 120, rotation: 0, params: { voltageV: 9 } },
        { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 300, y: 120, rotation: 0, params: { resistanceOhm: 1000 } },
        { instanceId: 'r2', defId: 'passive_resistor', label: 'R2', x: 500, y: 120, rotation: 0, params: { resistanceOhm: 1000 } },
        { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 680, y: 200, rotation: 0, params: { voltageV: 0 } },
        { instanceId: 'dmm1', defId: 'inst_multimeter_digital', label: 'DMM1', x: 240, y: 280, rotation: 0, params: { mode: 'VDC' } },
      ];
      let wires: CircuitWire[] = [
        { id: 'w_bat_r1', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
        { id: 'w_r1_r2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'r2', toPinId: 'P1', color: '#F59E0B' },
        { id: 'w_r2_gnd', fromCompId: 'r2', fromPinId: 'P2', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
        { id: 'w_bat_gnd', fromCompId: 'bat1', fromPinId: 'NEG', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      ];

      // 3a) Permitir múltiples cables en el mismo pin (ej. conectar COM del Tester al mismo pin NEG de la batería que ya tiene w_bat_gnd)
      assertEqual(
        canConnectPins({ compId: 'dmm1', pinId: 'COM' }, { compId: 'bat1', pinId: 'NEG' }, wires),
        true,
        'Debe permitir añadir múltiples cables al mismo pin para conexiones en paralelo',
      );
      wires.push({
        id: 'w_dmm_com',
        fromCompId: 'dmm1',
        fromPinId: 'COM',
        toCompId: 'bat1',
        toPinId: 'NEG',
        color: '#1E293B',
      });

      // 3b) Detección de proximidad punto-segmento (<= 10px) sobre el cable w_bat_r1 entre Batería (+V) y R1 (P1)
      const pStart = getPlacedPinWorldPosition(components[0], catalogMap.get('source_battery')!, 'POS');
      const pEnd = getPlacedPinWorldPosition(components[1], catalogMap.get('passive_resistor')!, 'P1');
      const midPt = { x: Math.round((pStart.x + pEnd.x) / 2), y: Math.round((pStart.y + pEnd.y) / 2) };
      const segDist = distancePointToSegment({ x: midPt.x, y: midPt.y + 4 }, pStart, pEnd);
      assertOk(segDist.distance <= 10, 'El punto cercano al cable debe estar dentro de <= 10px');

      const wireHit = findNearestWireHit({ x: midPt.x, y: midPt.y + 3 }, wires, components, catalogMap, 10);
      assertOk(wireHit, 'findNearestWireHit debe detectar el cable existente w_bat_r1');
      assertEqual(wireHit.wire.id, 'w_bat_r1');

      // 3c) Auto-Empalme: al hacer clic sobre el cable w_bat_r1 trayendo cable desde dmm1:POS, se crea Nodo y conecta en paralelo
      const splitRes = splitWireWithJunctionNode({
        wireId: wireHit.wire.id,
        splitPoint: wireHit.closestPoint,
        components,
        wires,
        connectFrom: { compId: 'dmm1', pinId: 'POS' },
        newWireColor: '#EF4444',
        snapEnabled: true,
      });
      assertOk(splitRes.junctionComp, 'Debe crearse el componente conn_junction_node');
      assertEqual(splitRes.junctionComp.defId, 'conn_junction_node');
      components = splitRes.components;
      wires = splitRes.wires;
      // Original w_bat_r1 reemplazado por 2 segmentos + 1 derivación al Tester (+2 cables netos)
      assertEqual(wires.length, 7);

      // 3d) Verificación eléctrica: el Tester en paralelo vía Auto-Nodo debe leer EXACTAMENTE 9.00 V
      const vMap = solveCircuitDcNodes(components, wires, catalogMap, true);
      const measuredV = (vMap['dmm1:POS'] ?? 0) - (vMap['dmm1:COM'] ?? 0);
      assertEqual(Number(measuredV.toFixed(2)), 9.0, 'El Tester en paralelo a la Batería 9V debe medir exactamente 9.00 V');
      // Y el nodo intermedio entre R1 y R2 debe ser exactamente 4.50 V
      assertEqual(Number((vMap['r1:P2'] ?? 0).toFixed(2)), 4.5, 'El nodo intermedio del divisor debe medir exactamente 4.50 V');
      // Sin cortocircuito directo
      assertEqual(detectDirectPowerGndShort(components, wires, catalogMap), false);
    },
  },
  {
    name: 'Test 4 — Arrastre individual/grupal con Snap-to-Grid 10px y coordenadas exactas bajo Zoom (50%, 100%, 175%)',
    fn: () => {
      const p100 = clientToCanvasCoords({
        clientX: 340,
        clientY: 220,
        rectLeft: 40,
        rectTop: 20,
        rectWidth: 1280,
        rectHeight: 800,
        panX: 0,
        panY: 0,
        zoomScale: 1,
      });
      assertDeepEqual(p100, { x: 300, y: 200 });

      const p50 = clientToCanvasCoords({
        clientX: 340,
        clientY: 220,
        rectLeft: 40,
        rectTop: 20,
        rectWidth: 1280,
        rectHeight: 800,
        panX: 100,
        panY: 50,
        zoomScale: 0.5,
      });
      assertDeepEqual(p50, { x: 700, y: 450 });

      const p175 = clientToCanvasCoords({
        clientX: 390,
        clientY: 195,
        rectLeft: 40,
        rectTop: 20,
        rectWidth: 1600,
        rectHeight: 800,
        panX: 20,
        panY: 10,
        zoomScale: 1.75,
      });
      assertDeepEqual(p175, { x: 220, y: 110 });

      const nextPan = computeFocalZoomPan({
        clientX: 540,
        clientY: 320,
        rectLeft: 40,
        rectTop: 20,
        rectWidth: 1280,
        rectHeight: 800,
        prevPanX: 50,
        prevPanY: 30,
        prevZoom: 1,
        nextZoom: 1.75,
      });
      const beforeFocus = clientToCanvasCoords({
        clientX: 540,
        clientY: 320,
        rectLeft: 40,
        rectTop: 20,
        rectWidth: 1280,
        rectHeight: 800,
        panX: 50,
        panY: 30,
        zoomScale: 1,
      });
      const afterFocus = clientToCanvasCoords({
        clientX: 540,
        clientY: 320,
        rectLeft: 40,
        rectTop: 20,
        rectWidth: 1280,
        rectHeight: 800,
        panX: nextPan.x,
        panY: nextPan.y,
        zoomScale: 1.75,
      });
      assertOk(Math.abs(beforeFocus.x - afterFocus.x) <= 1);
      assertOk(Math.abs(beforeFocus.y - afterFocus.y) <= 1);

      const { components } = buildSampleCircuit();
      const selected = new Set(['r_1', 'led_1']);
      const startPositions = new Map(components.map((c) => [c.instanceId, { x: c.x, y: c.y }]));

      const moved = moveSelectedComponents({
        components,
        selectedCompIds: selected,
        startPositions,
        deltaX: 73,
        deltaY: 47,
        snapEnabled: true,
        catalogMap,
      });
      const r1 = moved.find((c) => c.instanceId === 'r_1')!;
      const led1 = moved.find((c) => c.instanceId === 'led_1')!;
      assertEqual(r1.x, 370);
      assertEqual(r1.y, 170);
      assertEqual(led1.x - r1.x, 200);

      // Contra el borde 2400x1600 preserva geometría relativa exacta
      const movedFar = moveSelectedComponents({
        components,
        selectedCompIds: selected,
        startPositions,
        deltaX: 5000,
        deltaY: 5000,
        snapEnabled: true,
        catalogMap,
      });
      const farLed = movedFar.find((c) => c.instanceId === 'led_1')!;
      const farR = movedFar.find((c) => c.instanceId === 'r_1')!;
      assertOk(farLed.x <= LOGICAL_BOARD_W - 10);
      assertOk(farLed.y <= LOGICAL_BOARD_H - 10);
      assertEqual(farLed.x - farR.x, 200);
    },
  },
  {
    name: 'Test 5 — Selección Múltiple (Marquee), Copiar (Ctrl+C), Pegar (Ctrl+V) con cables internos y Eliminar (Delete)',
    fn: () => {
      const { components, wires } = buildSampleCircuit();

      // Marquee inverso (derecha-abajo -> izquierda-arriba)
      const res = selectEntitiesInMarquee({
        marquee: { startX: 610, startY: 200, endX: 280, endY: 100 },
        components,
        wires,
        catalogMap,
      });
      assertEqual(res.compIds.has('r_1'), true);
      assertEqual(res.compIds.has('led_1'), true);
      assertEqual(res.compIds.has('psu_1'), false);
      assertEqual(res.wireIds.has('w2'), true);

      // Copiar y pegar grupo seleccionado
      const clip = copySelectionToClipboard(components, wires, res.compIds);
      assertOk(clip);
      assertEqual(clip.components.length, 2);
      assertEqual(clip.wires.length, 1);

      const pasted = pasteClipboard({
        clipboard: clip,
        existingComponents: components,
        existingWires: wires,
        catalogMap,
        offsetX: 20,
        offsetY: 20,
      });
      assertEqual(pasted.components.length, 6);
      assertEqual(pasted.wires.length, 4);

      const uniqueIds = new Set(pasted.components.map((c) => c.instanceId));
      assertEqual(uniqueIds.size, 6, 'No debe haber colisión de IDs al pegar');

      const newLabels = new Set(
        pasted.components.filter((c) => pasted.pastedCompIds.has(c.instanceId)).map((c) => c.label),
      );
      assertEqual(newLabels.has('R2'), true);
      assertEqual(newLabels.has('LED2'), true);

      // Eliminar el grupo recién pegado deja exactamente el circuito original
      const afterDelete = deleteSelection(
        pasted.components,
        pasted.wires,
        pasted.pastedCompIds,
        pasted.pastedWireIds,
      );
      assertEqual(afterDelete.components.length, 4);
      assertEqual(afterDelete.wires.length, 3);
    },
  },
  {
    name: 'Test 6 — Historial Undo / Redo completo incluyendo Nodos de Unión, Rotación, Ruteo Manhattan, Pin Snapping y Evaluador de Lección',
    fn: () => {
      const initial = buildSampleCircuit();
      let hist = createHistoryState();
      let state = initial;

      // Paso 1: Crear Nodo de Unión dividiendo w1
      hist = pushHistorySnapshot(hist, state);
      const split = splitWireWithJunctionNode({
        wireId: 'w1',
        splitPoint: { x: 250, y: 146 },
        components: state.components,
        wires: state.wires,
        snapEnabled: true,
      });
      assertOk(split.junctionComp);
      state = { components: split.components, wires: split.wires };
      assertEqual(state.components.length, 5);
      assertEqual(state.wires.length, 4);

      // Paso 2: Rotar R1 90°
      hist = pushHistorySnapshot(hist, state);
      state = {
        components: rotateSelectedComponents(state.components, new Set(['r_1'])),
        wires: state.wires,
      };
      assertEqual(state.components.find((c) => c.instanceId === 'r_1')?.rotation, 90);

      // Deshacer Paso 2 -> R1 vuelve a 0°, nodo sigue presente
      const u1 = undoHistory(hist, state);
      assertOk(u1.snapshot);
      hist = u1.history;
      state = u1.snapshot;
      assertEqual(state.components.find((c) => c.instanceId === 'r_1')?.rotation, 0);
      assertEqual(state.components.length, 5);

      // Deshacer Paso 1 -> Nodo eliminado y cable original w1 restaurado
      const u2 = undoHistory(hist, state);
      assertOk(u2.snapshot);
      hist = u2.history;
      state = u2.snapshot;
      assertEqual(state.components.length, 4);
      assertEqual(state.wires.length, 3);

      // Rehacer Paso 1 -> Nodo vuelve a aparecer
      const r1 = redoHistory(hist, state);
      assertOk(r1.snapshot);
      hist = r1.history;
      state = r1.snapshot;
      assertEqual(state.components.length, 5);
      assertEqual(state.wires.length, 4);

      // Ruteo Manhattan + Pin Snapping (<14px) + Junction Dots + Evaluador eb-1
      const pathD = buildManhattanWirePath({ x: 100, y: 100 }, { x: 300, y: 200 }, 'right', 0, 'left', 0);
      assertOk(pathD.startsWith('M 100 100') && pathD.endsWith('L 300 200'));

      const hit = findNearestPin({ x: 305, y: 148 }, initial.components, catalogMap, 14);
      assertOk(hit && hit.compId === 'r_1' && hit.pinId === 'P1');

      const dots = findWireJunctionDots(state.wires, state.components, catalogMap);
      assertOk(dots.length >= 1, 'El nodo de unión con 2+ cables debe generar punto de nodo');

      const evalOk = evaluateLessonPractice(
        'eb-1',
        initial.components,
        initial.wires,
        catalogMap,
        {
          pinVoltages: { 'led_1:A': 3.2, 'led_1:K': 0 },
          ledBrightness: { led_1: 0.9 },
          componentCurrentsMa: { r_1: 9.1 },
        },
        true,
      );
      assertEqual(evalOk.passed, true);
    },
  },
];

export function runAllCanvasEditorTests(): { passed: number; failed: number } {
  let passed = 0;
  let failed = 0;
  for (const t of SUITE) {
    try {
      t.fn();
      console.log(`✔ ${t.name}`);
      passed += 1;
    } catch (err) {
      console.error(`✖ ${t.name}`);
      console.error(err);
      failed += 1;
    }
  }
  console.log(`\nResultado CAD Suite: ${passed}/${SUITE.length} pruebas aprobadas, ${failed} fallidas.`);
  return { passed, failed };
}

// Auto-ejecutar cuando se corre desde CLI en Node.js (compatible con tsconfig browser y Node)
const nodeProcess = (globalThis as { process?: { env?: Record<string, string>; exitCode?: number } }).process;
if (nodeProcess?.env?.RUN_CAD_TESTS === '1') {
  const { failed } = runAllCanvasEditorTests();
  if (failed > 0) {
    nodeProcess.exitCode = 1;
  }
}
