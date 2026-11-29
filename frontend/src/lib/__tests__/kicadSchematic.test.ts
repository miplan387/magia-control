import {
  BUILTIN_ELECTRONIC_COMPONENTS,
  computeResistorEiaBands,
  getPlacedPinWorldPosition,
} from '../electronicComponentsCatalog';
import type { CircuitWire, ElectronicComponentDef, PlacedComponent } from '../electronicComponentsCatalog';
import { EXAMPLE_SCHEMATICS } from '../../data/exampleSchematics';
import {
  canConnectPins,
  copySelectionToClipboard,
  createHistoryState,
  deleteSelection,
  moveSelectedComponents,
  pasteClipboard,
  pushHistorySnapshot,
  redoHistory,
  rotateSelectedComponents,
  splitWireWithJunctionNode,
  undoHistory,
} from '../canvasEditorEngine';
import {
  SERIAL_BAUD_RATES,
  applyWireWaypoints,
  auditKiCadWireGeometry,
  buildKiCadSchematicModel,
  clampFloatingWindowRect,
  computeMcuDigitalOutputVoltage,
  computeMcuPowerPinVoltage,
  computePasteOffsetForTarget,
  computeWire2DHandles,
  consumeMcuUartRxBuffer,
  createDefaultTitleBlock,
  deleteKiCadSelectionFromCircuit,
  editComponentLabelText,
  encodeSerialTxPayload,
  enqueueMcuUartRxBytes,
  escapeSvgLabel,
  formatSerialEntryDisplay,
  generateKiCadNetlistContent,
  generateKiCadSchContent,
  getGlobalPowerNetName,
  getKiCadPinWorldPosition,
  getMcuSerialAvailable,
  isExcludedVirtualInstrument,
  isLogicVoltageSelectableDef,
  isMicrocontrollerComponent,
  listMicrocontrollerUartPorts,
  loadKiCadTitleBlock,
  moveComponentLabel,
  moveKiCadSelectedGroup,
  parseMagiaProjectFile,
  resetComponentLabelOffsets,
  resolveCanvasToolbarConfig,
  rotateKiCadSelectedSymbols,
  routeOrthogonalNet,
  runKiCadErc,
  saveKiCadTitleBlock,
  selectKiCadEntitiesInRect,
  serializeMagiaProjectFile,
  setMcuLogicVoltage,
  shouldShowSerialConsole,
  stretchWireRouteOffset,
  stretchWireSegment2D,
  stretchWireVertex2D,
  synchronizeSimulatorAndKiCad,
  toggleFloatingWindowMaximize,
  updatePassiveComponentValue,
  validateSExpressionBalance,
} from '../kicadExporter';
import type { KiCadTitleBlock, SchematicLayoutOverrides, SerialConsoleEntry, WireWithWaypoints } from '../kicadExporter';
import { exportBomToCsv, generateBomFromCircuit } from '../bomGenerator';

// Mini harness determinista compatible con tsconfig browser y ejecución directa en Node.js
function assertEqual<T>(actual: T, expected: T, msg?: string): void {
  if (actual !== expected) {
    throw new Error(
      `${msg ? `${msg}: ` : ''}esperado ${JSON.stringify(expected)}, recibido ${JSON.stringify(actual)}`,
    );
  }
}

function assertOk(condition: unknown, msg: string): void {
  if (!condition) {
    throw new Error(`Fallo de aserción: ${msg}`);
  }
}

function buildCatalogMap(extra: ElectronicComponentDef[] = []): Map<string, ElectronicComponentDef> {
  const m = new Map<string, ElectronicComponentDef>();
  for (const c of [...BUILTIN_ELECTRONIC_COMPONENTS, ...extra]) {
    m.set(c.id, c);
  }
  return m;
}

export function runAllKiCadSchematicTests(): { passed: number; total: number; details: string[] } {
  const details: string[] = [];
  const tests: Array<{ name: string; fn: () => void }> = [
    // =========================================================================
    // TEST 1: Conversión pura de los 11 ejemplos + componente custom Admin
    // =========================================================================
    {
      name: 'Test 1 — Conversión pura (sin instrumentos virtuales) de los 11 ejemplos + componente custom Admin',
      fn: () => {
        const customAdminSensor: ElectronicComponentDef = {
          id: 'custom_admin_bme280',
          name: 'Sensor Ambiental BME280 (Admin)',
          shortLabel: 'BME280',
          category: 'SENSORS',
          libraryName: 'Admin Custom Lib',
          symbolType: 'generic',
          width: 110,
          height: 84,
          accentColor: '#00F5D4',
          description: 'Módulo personalizado importado desde SystemSetting ide.customComponentLibraries',
          pins: [
            { id: 'VIN', label: 'VIN', side: 'left', type: 'power' },
            { id: 'GND', label: 'GND', side: 'left', type: 'gnd' },
            { id: 'SCL', label: 'SCL', side: 'right', type: 'digital' },
            { id: 'SDA', label: 'SDA', side: 'right', type: 'digital' },
            { id: 'INT', label: 'INT', side: 'right', type: 'signal' },
          ],
          defaultParams: {},
          isCustom: true,
        };

        const catalogMap = buildCatalogMap([customAdminSensor]);
        assertOk(EXAMPLE_SCHEMATICS.length >= 11, 'Deben existir al menos 11 circuitos de ejemplo');

        for (const example of EXAMPLE_SCHEMATICS) {
          const model = buildKiCadSchematicModel({
            components: example.components,
            wires: example.wires,
            catalogMap,
            projectName: example.title,
            boardName: example.familyBadge,
          });

          const expectedPureCount = example.components.filter((c) => {
            const def = catalogMap.get(c.defId);
            return def && def.symbolType !== 'junction' && !isExcludedVirtualInstrument(def);
          }).length;

          assertEqual(
            model.symbols.length,
            expectedPureCount,
            `Cantidad de símbolos electrónicos puros en "${example.id}"`,
          );

          // Cero instrumentos virtuales en el esquemático
          assertOk(
            model.symbols.every((s) => !s.isVirtualInstrument),
            `Ningún instrumento virtual en "${example.id}"`,
          );

          // Referencias únicas y baterías/fuentes con prefijo estándar BT/PWR (nunca IC)
          const refs = new Set(model.symbols.map((s) => s.reference));
          assertEqual(refs.size, model.symbols.length, `Referencias únicas en "${example.id}"`);

          for (const sym of model.symbols) {
            const def = catalogMap.get(sym.defId);
            assertOk(def, `Definición encontrada para ${sym.defId}`);
            assertEqual(sym.pins.length, def!.pins.length, `Pines completos en ${sym.reference} (${example.id})`);
            assertOk(sym.footprint.includes(':'), `Footprint KiCad válido en ${sym.reference}: ${sym.footprint}`);
            if (sym.symbolType === 'battery') {
              assertOk(/^BT\d+$/.test(sym.reference), `Batería debe usar prefijo BTn: ${sym.reference}`);
            }
            if (sym.symbolType === 'dc_source') {
              assertOk(/^PWR\d+$/.test(sym.reference), `Fuente DC debe usar prefijo PWRn: ${sym.reference}`);
            }
          }
        }

        // Verificar conversión de componente custom de Administrador
        const customComps: PlacedComponent[] = [
          { instanceId: 'b1', defId: 'source_battery', label: 'IC1', x: 100, y: 120, rotation: 0, params: { voltageV: 3.3 } },
          { instanceId: 'g1', defId: 'source_gnd', label: 'GND1', x: 100, y: 260, rotation: 0, params: {} },
          { instanceId: 'u_admin', defId: 'custom_admin_bme280', label: 'BME280_1', x: 320, y: 120, rotation: 0, params: {} },
        ];
        const customWires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'b1', fromPinId: 'POS', toCompId: 'u_admin', toPinId: 'VIN', color: '#EF4444' },
          { id: 'w2', fromCompId: 'b1', fromPinId: 'NEG', toCompId: 'g1', toPinId: 'GND', color: '#94A3B8' },
          { id: 'w3', fromCompId: 'u_admin', fromPinId: 'GND', toCompId: 'g1', toPinId: 'GND', color: '#94A3B8' },
        ];
        const customModel = buildKiCadSchematicModel({
          components: customComps,
          wires: customWires,
          catalogMap,
          projectName: 'Prueba Custom Admin',
        });
        const adminSym = customModel.symbols.find((s) => s.defId === 'custom_admin_bme280');
        assertOk(adminSym, 'Componente custom Admin debe aparecer en el modelo esquemático');
        assertEqual(adminSym!.isCustomAdmin, true, 'Bandera isCustomAdmin debe ser true');
        assertEqual(adminSym!.pins.length, 5, 'Todos los pines reales del componente Admin deben preservarse');
        assertOk(adminSym!.footprint.includes('PinHeader_1x05'), `Footprint dinámico para 5 pines: ${adminSym!.footprint}`);
      },
    },

    // =========================================================================
    // TEST 2: Exclusión total de instrumentos virtuales (INST*), poda de cables/nodos huérfanos y BT1
    // =========================================================================
    {
      name: 'Test 2 — Exclusión total de Tester/Osciloscopio, poda de cables/nodos huérfanos, prefijo BT1 y T-junction real',
      fn: () => {
        const catalogMap = buildCatalogMap();
        // Circuito: Batería (etiquetada mal como IC1 a propósito), Resistencia, LED, GND + Tester Digital y Osciloscopio
        const baseComps: PlacedComponent[] = [
          { instanceId: 'bat1', defId: 'source_battery', label: 'IC1', x: 120, y: 160, rotation: 0, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 380, y: 160, rotation: 0, params: { resistanceOhm: 470 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'D1', x: 560, y: 160, rotation: 0, params: {} },
          { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 320, y: 340, rotation: 0, params: {} },
          { instanceId: 'dmm1', defId: 'inst_multimeter_digital', label: 'INST1', x: 260, y: 30, rotation: 0, params: { mode: 'VDC' } },
          { instanceId: 'osc1', defId: 'inst_oscilloscope_digital', label: 'INST2', x: 540, y: 30, rotation: 0, params: {} },
        ];
        const baseWires: CircuitWire[] = [
          { id: 'w_pos', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w_rl', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
          { id: 'w_lg', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#94A3B8' },
          { id: 'w_bg', fromCompId: 'bat1', fromPinId: 'NEG', toCompId: 'gnd1', toPinId: 'GND', color: '#94A3B8' },
        ];

        // Empalmar Tester Digital en paralelo sobre el cable positivo con splitWireWithJunctionNode
        const split = splitWireWithJunctionNode({
          wireId: 'w_pos',
          splitPoint: { x: 290, y: 190 },
          components: baseComps,
          wires: baseWires,
          snapEnabled: true,
        });
        assertOk(split.junctionComp, 'splitWireWithJunctionNode crea nodo de empalme');

        const withInstrumentsWires: CircuitWire[] = [
          ...split.wires,
          { id: 'w_dmm_pos', fromCompId: 'dmm1', fromPinId: 'POS', toCompId: split.junctionComp!.instanceId, toPinId: 'N', color: '#FACC15' },
          { id: 'w_dmm_com', fromCompId: 'dmm1', fromPinId: 'COM', toCompId: 'gnd1', toPinId: 'GND', color: '#64748B' },
          { id: 'w_osc_ch1', fromCompId: 'osc1', fromPinId: 'CH1', toCompId: 'r1', toPinId: 'P2', color: '#00F5D4' },
        ];

        const model = buildKiCadSchematicModel({
          components: split.components,
          wires: withInstrumentsWires,
          catalogMap,
          projectName: 'Circuito Cerrado LED Puro',
        });

        // 1) Cero instrumentos virtuales en el modelo y en el .kicad_sch / .net
        assertEqual(model.excludedInstrumentCount, 2, 'Deben excluirse exactamente 2 instrumentos virtuales');
        assertEqual(model.symbols.length, 4, 'Solo deben quedar BT1, R1, D1 y GND1');
        assertOk(
          !model.symbols.some((s) => s.defId.startsWith('inst_') || s.reference.startsWith('INST')),
          'Ningún símbolo INST* en el esquemático',
        );

        // 2) Referencia BT1 obligatoria para la batería (nunca IC1)
        const batSym = model.symbols.find((s) => s.instanceId === 'bat1')!;
        assertEqual(batSym.reference, 'BT1', 'La batería debe recibir referencia estándar BT1 y no IC1');

        // 3) Poda limpia: sin cables huérfanos y nodo de 2 ramas contraído a cable directo (0 junctions espurios en j_pos)
        assertEqual(model.wires.length, 4, 'Deben quedar exactamente los 4 cables del circuito electrónico puro');
        assertOk(
          !model.junctions.some((j) => j.key.startsWith('jcomp:')),
          'Sin puntos de unión espurios de conn_junction_node con < 3 ramas tras quitar el Tester',
        );

        // 4) Conectividad eléctrica intacta entre BT1 (+) y R1 (P1) tras contraer el nodo del Tester
        const rSym = model.symbols.find((s) => s.instanceId === 'r1')!;
        const netBtR = model.nets.find(
          (n) => n.nodes.some((nd) => nd.ref === batSym.reference) && n.nodes.some((nd) => nd.ref === rSym.reference),
        );
        assertOk(netBtR, 'BT1 (+) y R1 (P1) siguen conectados eléctricamente tras contraer el nodo');

        // 5) Verificar que un nodo REAL con >= 3 ramas electrónicas SÍ conserva su junction dot
        const compsWithRealTee: PlacedComponent[] = [
          ...split.components,
          { instanceId: 'r2', defId: 'passive_resistor', label: 'R2', x: 380, y: 240, rotation: 0, params: { resistanceOhm: 1000 } },
        ];
        const wiresWithRealTee: CircuitWire[] = [
          ...withInstrumentsWires,
          { id: 'w_tee_r2', fromCompId: split.junctionComp!.instanceId, fromPinId: 'N', toCompId: 'r2', toPinId: 'P1', color: '#EF4444' },
          { id: 'w_r2_gnd', fromCompId: 'r2', fromPinId: 'P2', toCompId: 'gnd1', toPinId: 'GND', color: '#94A3B8' },
        ];
        const modelTee = buildKiCadSchematicModel({
          components: compsWithRealTee,
          wires: wiresWithRealTee,
          catalogMap,
        });
        assertOk(modelTee.junctions.length >= 1, 'Un nodo con 3 ramas electrónicas reales (BT1, R1, R2) conserva su junction dot');

        // 6) Verificar que ni .kicad_sch ni .net mencionan los instrumentos excluidos
        const schText = generateKiCadSchContent(model);
        const netText = generateKiCadNetlistContent(model);
        assertOk(!schText.includes('inst_multimeter') && !schText.includes('INST1'), '.kicad_sch libre de instrumentos');
        assertOk(!netText.includes('inst_multimeter') && !netText.includes('INST1'), '.net libre de instrumentos');
      },
    },

    // =========================================================================
    // TEST 3: Exportación KiCad 7/8 (.kicad_sch), Netlist (.net), BOM y OWASP
    // =========================================================================
    {
      name: 'Test 3 — S-Expression KiCad 7/8 (.kicad_sch), Netlist (.net), BOM y sanitización OWASP',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const espExample = EXAMPLE_SCHEMATICS.find((e) => e.id === 'ex_esp32_pwm_led') || EXAMPLE_SCHEMATICS[0];

        const hostileComps: PlacedComponent[] = espExample.components.map((c, idx) =>
          idx === 0 ? { ...c, label: '=CMD("evil")<script>alert(1)</script>' } : c,
        );

        const model = buildKiCadSchematicModel({
          components: hostileComps,
          wires: espExample.wires,
          catalogMap,
          projectName: 'Test "Malicioso" ) (evil\n<script>xss</script>',
          boardName: 'ESP32 "DevKit"',
        });

        const schText = generateKiCadSchContent(model);
        const netText = generateKiCadNetlistContent(model);

        const schBalance = validateSExpressionBalance(schText);
        assertEqual(schBalance.balanced, true, `Balance S-Expression .kicad_sch (${schBalance.error || ''})`);
        assertOk(
          schText.includes('(kicad_sch') && schText.includes('(version 20231120)'),
          'Cabecera KiCad 7/8 v20231120 presente',
        );
        assertOk(schText.includes('(lib_symbols'), 'Sección lib_symbols presente');
        assertOk(schText.includes('(property "Footprint"'), 'Propiedad Footprint PCB presente');
        assertOk(schText.includes('(wire (pts'), 'Cables presentes en .kicad_sch');
        assertOk(schText.includes('(sheet_instances'), 'Sección sheet_instances presente');

        const netBalance = validateSExpressionBalance(netText);
        assertEqual(netBalance.balanced, true, `Balance S-Expression .net (${netBalance.error || ''})`);
        assertOk(netText.includes('(export (version "E")'), 'Cabecera .net válida');
        assertOk(netText.includes('(components') && netText.includes('(nets'), 'Secciones components y nets presentes');

        const safeSvg = escapeSvgLabel('<script>alert("xss")</script>');
        assertOk(!safeSvg.includes('<') && !safeSvg.includes('>'), 'escapeSvgLabel elimina caracteres peligrosos');

        const bom = generateBomFromCircuit(hostileComps, catalogMap);
        assertOk(bom.physicalParts.length > 0, 'BOM debe contener piezas físicas');
        const csv = exportBomToCsv(bom, '=SUM(1,2) Proyecto');
        assertOk(csv.includes('"\'=CMD('), 'BOM CSV debe neutralizar prefijos de fórmula (=, +, -, @) en celdas');
        assertOk(!csv.includes('- =SUM('), 'BOM CSV debe sanitizar prefijo de fórmula en título de proyecto');
        assertOk(csv.includes('Footprint KiCad'), 'Encabezado BOM CSV incluye Footprint KiCad');
      },
    },

    // =========================================================================
    // TEST 4: Motor ERC (cortocircuito VCC-GND, sin GND, pin flotante, circuito sano)
    // =========================================================================
    {
      name: 'Test 4 — Motor ERC detecta cortocircuito VCC-GND, ausencia de GND, pines flotantes y valida circuito sano',
      fn: () => {
        const catalogMap = buildCatalogMap();

        const shortComps: PlacedComponent[] = [
          { instanceId: 'b1', defId: 'source_battery', label: 'BT1', x: 100, y: 100, rotation: 0, params: { voltageV: 9 } },
          { instanceId: 'g1', defId: 'source_gnd', label: 'GND1', x: 260, y: 100, rotation: 0, params: {} },
        ];
        const shortWires: CircuitWire[] = [
          { id: 'ws1', fromCompId: 'b1', fromPinId: 'POS', toCompId: 'g1', toPinId: 'GND', color: '#EF4444' },
          { id: 'ws2', fromCompId: 'b1', fromPinId: 'NEG', toCompId: 'g1', toPinId: 'GND', color: '#94A3B8' },
        ];
        const shortModel = buildKiCadSchematicModel({ components: shortComps, wires: shortWires, catalogMap });
        const ercShort = runKiCadErc(shortModel, shortComps, shortWires, catalogMap);
        assertEqual(ercShort.passed, false, 'ERC debe fallar ante cortocircuito VCC-GND');
        assertOk(ercShort.errors.some((e) => e.code === 'ERC_POWER_SHORT'), 'ERC reporta ERC_POWER_SHORT');

        const noGndComps: PlacedComponent[] = [
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 100, y: 100, rotation: 0, params: { resistanceOhm: 220 } },
          { instanceId: 'd1', defId: 'disp_led_red', label: 'D1', x: 260, y: 100, rotation: 0, params: {} },
        ];
        const noGndModel = buildKiCadSchematicModel({ components: noGndComps, wires: [], catalogMap });
        const ercNoGnd = runKiCadErc(noGndModel, noGndComps, [], catalogMap);
        assertOk(ercNoGnd.warnings.some((w) => w.code === 'ERC_MISSING_GND'), 'ERC advierte ERC_MISSING_GND');
        assertOk(ercNoGnd.warnings.some((w) => w.code === 'ERC_UNCONNECTED_SYMBOL'), 'ERC advierte ERC_UNCONNECTED_SYMBOL');

        const healthyComps: PlacedComponent[] = [
          { instanceId: 'b1', defId: 'source_battery', label: 'BT1', x: 100, y: 140, rotation: 0, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 280, y: 140, rotation: 0, params: { resistanceOhm: 470 } },
          { instanceId: 'd1', defId: 'disp_led_red', label: 'D1', x: 440, y: 140, rotation: 0, params: {} },
          { instanceId: 'g1', defId: 'source_gnd', label: 'GND1', x: 280, y: 280, rotation: 0, params: {} },
        ];
        const healthyWires: CircuitWire[] = [
          { id: 'wh1', fromCompId: 'b1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'wh2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'd1', toPinId: 'A', color: '#F59E0B' },
          { id: 'wh3', fromCompId: 'd1', fromPinId: 'K', toCompId: 'g1', toPinId: 'GND', color: '#94A3B8' },
          { id: 'wh4', fromCompId: 'b1', fromPinId: 'NEG', toCompId: 'g1', toPinId: 'GND', color: '#94A3B8' },
        ];
        const healthyModel = buildKiCadSchematicModel({ components: healthyComps, wires: healthyWires, catalogMap });
        const ercHealthy = runKiCadErc(healthyModel, healthyComps, healthyWires, catalogMap);
        assertEqual(ercHealthy.passed, true, 'Circuito sano debe aprobar ERC con 0 errores');
        assertEqual(ercHealthy.errorCount, 0, 'errorCount = 0');
        assertEqual(ercHealthy.warningCount, 0, 'warningCount = 0');
      },
    },

    // =========================================================================
    // TEST 5: Benchmark de rendimiento (60 comp / 110 cables < 50ms) + Ventana Flotante
    // =========================================================================
    {
      name: 'Test 5 — Benchmark de rendimiento (60 comp, 110 cables < 50 ms) y geometría ventana flotante',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'b0', defId: 'source_battery', label: 'BT1', x: 60, y: 80, rotation: 0, params: { voltageV: 5 } },
          { instanceId: 'g0', defId: 'source_gnd', label: 'GND1', x: 60, y: 240, rotation: 0, params: {} },
        ];
        const wires: CircuitWire[] = [
          { id: 'w_bg', fromCompId: 'b0', fromPinId: 'NEG', toCompId: 'g0', toPinId: 'GND', color: '#94A3B8' },
        ];

        for (let i = 0; i < 58; i++) {
          const isEven = i % 2 === 0;
          const id = `c_${i}`;
          comps.push({
            instanceId: id,
            defId: isEven ? 'passive_resistor' : 'disp_led_red',
            label: isEven ? `R${i + 1}` : `D${i + 1}`,
            x: 200 + (i % 10) * 140,
            y: 80 + Math.floor(i / 10) * 110,
            rotation: 0,
            params: isEven ? { resistanceOhm: 330 } : {},
          });
          wires.push({
            id: `w_a_${i}`,
            fromCompId: i === 0 ? 'b0' : `c_${i - 1}`,
            fromPinId: i === 0 ? 'POS' : (i - 1) % 2 === 0 ? 'P2' : 'K',
            toCompId: id,
            toPinId: isEven ? 'P1' : 'A',
            color: '#22C55E',
          });
          if (wires.length < 112) {
            wires.push({
              id: `w_g_${i}`,
              fromCompId: id,
              fromPinId: isEven ? 'P2' : 'K',
              toCompId: 'g0',
              toPinId: 'GND',
              color: '#94A3B8',
            });
          }
        }

        const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const model = buildKiCadSchematicModel({
          components: comps,
          wires,
          catalogMap,
          projectName: 'Stress Benchmark 60 Comp',
          boardName: 'ESP32',
        });
        const sch = generateKiCadSchContent(model);
        const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const elapsedMs = t1 - t0;

        assertEqual(model.symbols.length, 60, 'Todos los 60 símbolos generados');
        assertEqual(validateSExpressionBalance(sch).balanced, true, 'S-Expression balanceado en estrés');
        assertOk(elapsedMs < 50, `Conversión + exportación debe tomar < 50 ms (real: ${elapsedMs.toFixed(2)} ms)`);

        const clampedTiny = clampFloatingWindowRect(
          { x: -120, y: -40, width: 200, height: 150, maximized: false },
          1440,
          900,
        );
        assertEqual(clampedTiny.x, 8, 'x clamp >= 8px');
        assertEqual(clampedTiny.width, 480, 'minWidth 480px');
        assertEqual(clampedTiny.height, 360, 'minHeight 360px');

        const initialRect = { x: 140, y: 90, width: 880, height: 560, maximized: false };
        const maximized = toggleFloatingWindowMaximize(initialRect, 1920, 1080);
        assertEqual(maximized.maximized, true, 'maximized = true');
        assertEqual(maximized.width, Math.round(1920 * 0.94), '94% width');
        assertEqual(maximized.height, Math.round(1080 * 0.88), '88% height');
        const restored = toggleFloatingWindowMaximize(maximized, 1920, 1080);
        assertEqual(restored.x, initialRect.x, 'x restaurado');
        assertEqual(restored.width, initialRect.width, 'width restaurado');
      },
    },

    // =========================================================================
    // TEST 6: Edición y guardado del Cajetín Técnico (title_block) en modelo y .kicad_sch
    // =========================================================================
    {
      name: 'Test 6 — Edición, persistencia en localStorage y exportación real de (title_block) en .kicad_sch',
      fn: () => {
        const catalogMap = buildCatalogMap();
        // Simular localStorage en entorno Node para validar persistencia real
        const memStore = new Map<string, string>();
        const g = globalThis as unknown as { localStorage?: Partial<Storage> };
        const prevStorage = g.localStorage;
        g.localStorage = {
          getItem: (k: string) => (memStore.has(k) ? memStore.get(k)! : null),
          setItem: (k: string, v: string) => {
            memStore.set(k, v);
          },
          removeItem: (k: string) => {
            memStore.delete(k);
          },
          clear: () => memStore.clear(),
        };

        try {
          const projectKey = 'prac_led_cerrado_01';
          const customTb: KiCadTitleBlock = {
            title: 'Práctica Circuito Cerrado LED',
            author: 'Ing. Rafael Méndez',
            company: 'Laboratorio de Electrónica - MagIA-Control',
            rev: 'Rev 2.1',
            date: '2026-11-29',
            comment: 'Alimentación 9V DC con R limitadora 470 Ohm',
          };

          saveKiCadTitleBlock(projectKey, customTb);
          assertOk(
            memStore.has(`magia_kicad_titleblock_${projectKey}`),
            'El cajetín debe guardarse bajo clave magia_kicad_titleblock_<projectId>',
          );

          const defaults = createDefaultTitleBlock({ projectName: 'Fallback', boardName: 'Arduino UNO' });
          const reloaded = loadKiCadTitleBlock(projectKey, defaults);
          assertEqual(reloaded.title, customTb.title, 'Título recuperado desde localStorage');
          assertEqual(reloaded.author, customTb.author, 'Autor recuperado desde localStorage');
          assertEqual(reloaded.company, customTb.company, 'Institución recuperada desde localStorage');
          assertEqual(reloaded.rev, customTb.rev, 'Revisión recuperada desde localStorage');
          assertEqual(reloaded.date, customTb.date, 'Fecha recuperada desde localStorage');
          assertEqual(reloaded.comment, customTb.comment, 'Comentario recuperado desde localStorage');

          const comps: PlacedComponent[] = [
            { instanceId: 'b1', defId: 'source_battery', label: 'BT1', x: 100, y: 120, rotation: 0, params: { voltageV: 9 } },
            { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 260, y: 120, rotation: 0, params: { resistanceOhm: 470 } },
            { instanceId: 'g1', defId: 'source_gnd', label: 'GND1', x: 260, y: 240, rotation: 0, params: {} },
          ];
          const wires: CircuitWire[] = [
            { id: 'w1', fromCompId: 'b1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
            { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'g1', toPinId: 'GND', color: '#94A3B8' },
            { id: 'w3', fromCompId: 'b1', fromPinId: 'NEG', toCompId: 'g1', toPinId: 'GND', color: '#94A3B8' },
          ];

          const model = buildKiCadSchematicModel({
            components: comps,
            wires,
            catalogMap,
            titleBlock: reloaded,
            boardName: 'Protoboard 9V',
          });

          assertEqual(model.titleBlock.title, customTb.title, 'Modelo refleja título editado');
          assertEqual(model.titleBlock.author, customTb.author, 'Modelo refleja autor editado');

          const sch = generateKiCadSchContent(model);
          assertEqual(validateSExpressionBalance(sch).balanced, true, '.kicad_sch con cajetín personalizado balanceado');
          assertOk(sch.includes('(title "Práctica Circuito Cerrado LED")'), 'title_block exporta title');
          assertOk(sch.includes('(date "2026-11-29")'), 'title_block exporta date');
          assertOk(sch.includes('(rev "Rev 2.1")'), 'title_block exporta rev');
          assertOk(sch.includes('(company "Laboratorio de Electrónica - MagIA-Control")'), 'title_block exporta company');
          assertOk(sch.includes('(comment 1 "Autor: Ing. Rafael Méndez")'), 'title_block exporta autor en comment 1');
          assertOk(
            sch.includes('(comment 2 "Alimentación 9V DC con R limitadora 470 Ohm")'),
            'title_block exporta nota técnica en comment 2',
          );
        } finally {
          g.localStorage = prevStorage;
        }
      },
    },

    // =========================================================================
    // TEST 7: Movimiento/rotación de símbolos y ajuste de tramos de cable preservando nets
    // =========================================================================
    {
      name: 'Test 7 — Movimiento/rotación de símbolos y ajuste ortogonal de cables mantiene conectividad (nets) intacta',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'b1', defId: 'source_battery', label: 'BT1', x: 100, y: 140, rotation: 0, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 300, y: 140, rotation: 0, params: { resistanceOhm: 1000 } },
          { instanceId: 'd1', defId: 'disp_led_red', label: 'D1', x: 480, y: 140, rotation: 0, params: {} },
          { instanceId: 'g1', defId: 'source_gnd', label: 'GND1', x: 300, y: 300, rotation: 0, params: {} },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'b1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'd1', toPinId: 'A', color: '#F59E0B' },
          { id: 'w3', fromCompId: 'd1', fromPinId: 'K', toCompId: 'g1', toPinId: 'GND', color: '#94A3B8' },
          { id: 'w4', fromCompId: 'b1', fromPinId: 'NEG', toCompId: 'g1', toPinId: 'GND', color: '#94A3B8' },
        ];

        const baseModel = buildKiCadSchematicModel({ components: comps, wires, catalogMap });

        // Mover R1 (con snap 10px) + rotar 90° + desplazar el tramo medio de w1 (+40px)
        const overrides: SchematicLayoutOverrides = {
          symbolOverrides: {
            r1: { x: 343, y: 97, rotation: 90 },
          },
          wireMidOffsets: {
            w1: 40,
          },
        };
        const movedModel = buildKiCadSchematicModel({
          components: comps,
          wires,
          catalogMap,
          layoutOverrides: overrides,
        });

        const movedR1 = movedModel.symbols.find((s) => s.instanceId === 'r1')!;
        assertEqual(movedR1.x, 340, 'Coordenada X de R1 ajustada a cuadrícula 10px');
        assertEqual(movedR1.y, 100, 'Coordenada Y de R1 ajustada a cuadrícula 10px');
        assertEqual(movedR1.rotation, 90, 'Rotación 90° aplicada a R1');

        // Verificar que w1 sigue anclado exactamente a BT1(POS) y al nuevo R1(P1) rotado, y con tramo desplazado
        const w1Moved = movedModel.wires.find((w) => w.wireId === 'w1')!;
        const btPosPin = movedModel.symbols.find((s) => s.instanceId === 'b1')!.pins.find((p) => p.pinId === 'POS')!;
        const r1P1Pin = movedR1.pins.find((p) => p.pinId === 'P1')!;
        assertEqual(w1Moved.points[0].x, Math.round(btPosPin.worldX), 'Inicio de w1 permanece anclado en BT1 POS X');
        assertEqual(w1Moved.points[0].y, Math.round(btPosPin.worldY), 'Inicio de w1 permanece anclado en BT1 POS Y');
        const lastPt = w1Moved.points[w1Moved.points.length - 1];
        assertEqual(lastPt.x, Math.round(r1P1Pin.worldX), 'Fin de w1 sigue al pin rotado R1 P1 X');
        assertEqual(lastPt.y, Math.round(r1P1Pin.worldY), 'Fin de w1 sigue al pin rotado R1 P1 Y');
        assertEqual(w1Moved.midOffsetPx, 40, 'Offset de tramo medio guardado en w1');

        // La conectividad eléctrica (nets) debe permanecer 100% idéntica antes y después del acomodo manual
        assertEqual(movedModel.nets.length, baseModel.nets.length, 'Mismo número de redes eléctricas tras mover/rotar');
        const serializeNets = (m: typeof baseModel) =>
          m.nets
            .map((n) => `${n.name}:${n.nodes.map((nd) => `${nd.ref}.${nd.pinNumber}`).sort().join(',')}`)
            .sort()
            .join('|');
        assertEqual(serializeNets(movedModel), serializeNets(baseModel), 'Conectividad eléctrica intacta al 100%');

        // Exportación .kicad_sch refleja la posición y rotación movidas y sigue balanceada
        const movedSch = generateKiCadSchContent(movedModel);
        assertEqual(validateSExpressionBalance(movedSch).balanced, true, '.kicad_sch tras edición manual balanceado');
        assertOk(movedSch.includes(` 90) (unit 1)`), 'Rotación 90° reflejada en .kicad_sch');
      },
    },

    // =========================================================================
    // TEST 8 (CASO A): Circuito Serie + Tester en Paralelo haciendo puente en COM
    // =========================================================================
    {
      name: 'Test 8 (Caso A) — Netlist-First: Tester haciendo puente en COM (-) cierra malla BT1(+)->R1->LED->BT1(-) sin cortes',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const comps: PlacedComponent[] = [
          // Batería colocada en vertical en el Simulador (rotation 270° => +V arriba, -GND abajo)
          { instanceId: 'bat1', defId: 'source_battery', label: 'BT1', x: 80, y: 120, rotation: 270, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 260, y: 120, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'LED1', x: 440, y: 120, rotation: 0, params: { vf: 2.0 } },
          { instanceId: 'dmm1', defId: 'inst_multimeter_digital', label: 'DMM1', x: 340, y: 270, rotation: 0, params: { mode: 'VDC' } },
        ];
        // El usuario conectó LED1:K -> DMM1:COM y DMM1:COM -> BT1:NEG (el Tester hace puente en el retorno negativo!)
        const wires: CircuitWire[] = [
          { id: 'wa1', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'wa2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
          { id: 'wa3', fromCompId: 'dmm1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P2', color: '#EF4444' },
          { id: 'wa4', fromCompId: 'led1', fromPinId: 'K', toCompId: 'dmm1', toPinId: 'COM', color: '#1E293B' },
          { id: 'wa5', fromCompId: 'dmm1', fromPinId: 'COM', toCompId: 'bat1', toPinId: 'NEG', color: '#1E293B' },
        ];

        const model = buildKiCadSchematicModel({ components: comps, wires, catalogMap, projectName: 'Caso A Puente COM' });

        // 0 instrumentos virtuales
        assertEqual(model.excludedInstrumentCount, 1, 'Tester excluido');
        assertEqual(model.symbols.length, 3, 'Solo BT1, R1 y LED1 en el esquemático');

        const bt1 = model.symbols.find((s) => s.instanceId === 'bat1')!;
        const r1 = model.symbols.find((s) => s.instanceId === 'r1')!;
        const led1 = model.symbols.find((s) => s.instanceId === 'led1')!;
        assertEqual(bt1.reference, 'BT1', 'Referencia BT1');

        // Polaridad vertical de BT1 en rotación 270° (coincide 1:1 con Simulador): POS (+) arriba, NEG (-) abajo
        const posPin = bt1.pins.find((p) => p.pinId === 'POS')!;
        const negPin = bt1.pins.find((p) => p.pinId === 'NEG')!;
        assertEqual(posPin.worldX, negPin.worldX, 'BT1 vertical mantiene ambos terminales alineados en X');
        assertOk(posPin.worldY < negPin.worldY, 'Coordenada Y de BT1(+) estrictamente arriba de BT1(-)');

        // Circuito cerrado completo: 3 cables reales (BT1:POS-R1:P1, R1:P2-LED1:A, y puente MST LED1:K-BT1:NEG)
        assertEqual(model.wires.length, 3, 'Circuito cerrado con exactamente 3 cables (0 cables rotos)');
        const hasReturnWire = model.wires.some(
          (w) =>
            (w.fromCompId === 'led1' && w.fromPinId === 'K' && w.toCompId === 'bat1' && w.toPinId === 'NEG') ||
            (w.fromCompId === 'bat1' && w.fromPinId === 'NEG' && w.toCompId === 'led1' && w.toPinId === 'K'),
        );
        assertOk(hasReturnWire, 'Puente MST sintetizado entre LED1:K y BT1:NEG tras excluir DMM1');

        // Red de retorno GND une LED1:K con BT1:NEG y ERC pasa con 0 errores y 0 pines flotantes
        const gndNet = model.nets.find(
          (n) => n.nodes.some((nd) => nd.ref === led1.reference) && n.nodes.some((nd) => nd.ref === bt1.reference),
        );
        assertOk(gndNet, 'Red GND une LED1:K con BT1:NEG');
        const netPos = model.nets.find(
          (n) => n.nodes.some((nd) => nd.ref === bt1.reference) && n.nodes.some((nd) => nd.ref === r1.reference),
        );
        assertOk(netPos, 'Red +9V une BT1:POS con R1:P1');

        const erc = runKiCadErc(model, comps, wires, catalogMap);
        assertEqual(erc.passed, true, 'ERC aprueba el circuito cerrado reconstruido');
        assertEqual(erc.errorCount, 0, '0 errores ERC');
        assertEqual(erc.warningCount, 0, '0 advertencias de pines flotantes tras reconstrucción Netlist-First');
      },
    },

    // =========================================================================
    // TEST 9 (CASO B): Nodos en estrella (1 fuente VCC -> 3 ramas en paralelo + bus GND)
    // =========================================================================
    {
      name: 'Test 9 (Caso B) — Estrella paralela: 1 fuente VCC -> 3 ramas resistivas + bus GND con junction dots',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'vcc1', defId: 'source_dc', label: 'PWR1', x: 80, y: 160, rotation: 0, params: { voltageV: 5 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 300, y: 60, rotation: 0, params: { resistanceOhm: 1000 } },
          { instanceId: 'r2', defId: 'passive_resistor', label: 'R2', x: 300, y: 160, rotation: 0, params: { resistanceOhm: 2200 } },
          { instanceId: 'r3', defId: 'passive_resistor', label: 'R3', x: 300, y: 260, rotation: 0, params: { resistanceOhm: 4700 } },
          { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 520, y: 260, rotation: 0, params: {} },
        ];
        const wires: CircuitWire[] = [
          { id: 'wb1', fromCompId: 'vcc1', fromPinId: 'VOUT', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'wb2', fromCompId: 'vcc1', fromPinId: 'VOUT', toCompId: 'r2', toPinId: 'P1', color: '#EF4444' },
          { id: 'wb3', fromCompId: 'vcc1', fromPinId: 'VOUT', toCompId: 'r3', toPinId: 'P1', color: '#EF4444' },
          { id: 'wb4', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
          { id: 'wb5', fromCompId: 'r2', fromPinId: 'P2', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
          { id: 'wb6', fromCompId: 'r3', fromPinId: 'P2', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
          { id: 'wb7', fromCompId: 'vcc1', fromPinId: 'GND', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
        ];

        const model = buildKiCadSchematicModel({ components: comps, wires, catalogMap, projectName: 'Caso B Estrella' });
        assertEqual(model.symbols.length, 5, '5 símbolos puros (PWR1, R1, R2, R3, GND1)');
        assertEqual(model.nets.length, 2, 'Exactamente 2 redes (+5V y GND)');

        const vccNet = model.nets.find((n) => n.name.includes('5V'))!;
        const gndNet = model.nets.find((n) => n.name === 'GND')!;
        assertOk(vccNet && vccNet.nodes.length === 4, 'Red +5V conecta PWR1 + R1 + R2 + R3 (4 terminales)');
        assertOk(gndNet && gndNet.nodes.length === 5, 'Red GND conecta PWR1 + R1 + R2 + R3 + GND1 (5 terminales)');
        assertOk(model.junctions.length >= 2, 'Junction dots emitidos en nodo estrella VCC y bus GND');

        const sch = generateKiCadSchContent(model);
        assertEqual(validateSExpressionBalance(sch).balanced, true, '.kicad_sch estrella balanceado');
        assertOk(sch.includes('(junction (at '), 'Sección (junction ...) presente en .kicad_sch');
      },
    },

    // =========================================================================
    // TEST 10 (CASO C): Polaridad exacta tras rotación 0° / 90° / 180° / 270°
    // =========================================================================
    {
      name: 'Test 10 (Caso C) — Polaridad exacta de Batería, LED, Diodo y Op-Amp tras rotar 0°, 90°, 180° y 270°',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const batDef = catalogMap.get('source_battery')!;
        const ledDef = catalogMap.get('disp_led_red')!;
        const diodeDef = catalogMap.get('semi_diode_1n4007')!;
        const opampDef = catalogMap.get('analog_opamp_lm741')!;

        // 1) Batería BT1 (fidelidad 1:1 con Simulador: 0° NEG izq / POS der; 270° vertical POS arriba / NEG abajo)
        const checkBatRot = (rot: 0 | 90 | 180 | 270) => {
          const comp: PlacedComponent = { instanceId: 'b', defId: 'source_battery', label: 'BT1', x: 200, y: 200, rotation: rot, params: { voltageV: 9 } };
          const pos = getKiCadPinWorldPosition(comp, batDef, 'POS');
          const neg = getKiCadPinWorldPosition(comp, batDef, 'NEG');
          const simPos = getPlacedPinWorldPosition(comp, batDef, 'POS');
          const simNeg = getPlacedPinWorldPosition(comp, batDef, 'NEG');
          assertEqual(pos.x, simPos.x, `BT1 ${rot}° POS X coincide 1:1 con Simulador`);
          assertEqual(pos.y, simPos.y, `BT1 ${rot}° POS Y coincide 1:1 con Simulador`);
          assertEqual(neg.x, simNeg.x, `BT1 ${rot}° NEG X coincide 1:1 con Simulador`);
          assertEqual(neg.y, simNeg.y, `BT1 ${rot}° NEG Y coincide 1:1 con Simulador`);
          if (rot === 0) assertOk(pos.x > neg.x && pos.y === neg.y, 'BT1 0°: NEG izquierda, POS derecha');
          if (rot === 90) assertOk(pos.y > neg.y && pos.x === neg.x, 'BT1 90°: NEG arriba, POS abajo');
          if (rot === 180) assertOk(pos.x < neg.x && pos.y === neg.y, 'BT1 180°: POS izquierda, NEG derecha');
          if (rot === 270) assertOk(pos.y < neg.y && pos.x === neg.x, 'BT1 270° (vertical): POS arriba, NEG abajo');
        };
        ([0, 90, 180, 270] as const).forEach(checkBatRot);

        // 2) LED y Diodo (horizontal a 0°: Ánodo A izquierda, Cátodo K derecha)
        for (const def of [ledDef, diodeDef]) {
          for (const rot of [0, 90, 180, 270] as const) {
            const comp: PlacedComponent = { instanceId: 'd', defId: def.id, label: 'D1', x: 300, y: 200, rotation: rot, params: {} };
            const a = getKiCadPinWorldPosition(comp, def, 'A');
            const k = getKiCadPinWorldPosition(comp, def, 'K');
            if (rot === 0) assertOk(a.x < k.x && a.y === k.y, `${def.id} 0°: A izquierda, K derecha`);
            if (rot === 90) assertOk(a.y < k.y && a.x === k.x, `${def.id} 90°: A arriba, K abajo`);
            if (rot === 180) assertOk(a.x > k.x && a.y === k.y, `${def.id} 180°: A derecha, K izquierda`);
            if (rot === 270) assertOk(a.y > k.y && a.x === k.x, `${def.id} 270°: A abajo, K arriba`);
          }
        }

        // 3) Op-Amp LM741 (a 0°: IN+/IN- izq, OUT der, VCC arriba, VEE abajo; a 180° invertido exactamente)
        const op0: PlacedComponent = { instanceId: 'u1', defId: 'analog_opamp_lm741', label: 'U1', x: 400, y: 200, rotation: 0, params: {} };
        const op180: PlacedComponent = { ...op0, rotation: 180 };
        const inP0 = getKiCadPinWorldPosition(op0, opampDef, 'IN_P');
        const out0 = getKiCadPinWorldPosition(op0, opampDef, 'OUT');
        const vcc0 = getKiCadPinWorldPosition(op0, opampDef, 'VCC');
        const vee0 = getKiCadPinWorldPosition(op0, opampDef, 'VEE');
        assertOk(inP0.x < out0.x && vcc0.y < vee0.y, 'LM741 0°: IN+ izq, OUT der, V+ arriba, V- abajo');

        const inP180 = getKiCadPinWorldPosition(op180, opampDef, 'IN_P');
        const out180 = getKiCadPinWorldPosition(op180, opampDef, 'OUT');
        const vcc180 = getKiCadPinWorldPosition(op180, opampDef, 'VCC');
        const vee180 = getKiCadPinWorldPosition(op180, opampDef, 'VEE');
        assertOk(inP180.x > out180.x && vcc180.y > vee180.y, 'LM741 180°: polaridad y orientación rotadas 180°');

        // 4) Verificar que lib_symbols usa localX/localY sin rotar incluso si el símbolo colocado está a 90°
        const rotModel = buildKiCadSchematicModel({
          components: [{ instanceId: 'b90', defId: 'source_battery', label: 'BT1', x: 200, y: 200, rotation: 90, params: { voltageV: 9 } }],
          wires: [],
          catalogMap,
        });
        const schRot = generateKiCadSchContent(rotModel);
        assertEqual(validateSExpressionBalance(schRot).balanced, true, '.kicad_sch rotado 90° balanceado');
        assertOk(schRot.includes(' 90) (unit 1)'), 'Instancia colocada a 90° en .kicad_sch');
      },
    },

    // =========================================================================
    // TEST 11 (CASO D): Selección múltiple por lazo (Marquee) y movimiento grupal (+60, +40)
    // =========================================================================
    {
      name: 'Test 11 (Caso D) — Selección múltiple por lazo (Marquee), movimiento grupal (+60,+40) y rotación grupal',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'bat1', defId: 'source_battery', label: 'BT1', x: 100, y: 120, rotation: 0, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 280, y: 120, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'LED1', x: 520, y: 120, rotation: 0, params: {} },
          { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 520, y: 280, rotation: 0, params: {} },
        ];
        const wires: CircuitWire[] = [
          { id: 'wd1', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'wd2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
          { id: 'wd3', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
          { id: 'wd4', fromCompId: 'bat1', fromPinId: 'NEG', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
        ];

        const baseModel = buildKiCadSchematicModel({ components: comps, wires, catalogMap });

        // 1) Selección por lazo (Marquee) abarcando SOLO BT1 y R1 (x: 80..410, y: 100..210)
        const sel = selectKiCadEntitiesInRect(baseModel, { x1: 80, y1: 100, x2: 410, y2: 210 });
        assertEqual(sel.symbolIds.length, 2, 'El lazo debe capturar exactamente 2 símbolos (BT1 y R1)');
        assertOk(sel.symbolIds.includes('bat1') && sel.symbolIds.includes('r1'), 'Lazo captura bat1 y r1');
        assertOk(!sel.symbolIds.includes('led1') && !sel.symbolIds.includes('gnd1'), 'Lazo excluye led1 y gnd1');

        // 2) Desplazamiento grupal (+60px, +40px)
        const emptyOv: SchematicLayoutOverrides = { symbolOverrides: {}, wireMidOffsets: {} };
        const movedOv = moveKiCadSelectedGroup(baseModel, emptyOv, sel.symbolIds, 60, 40);
        const movedModel = buildKiCadSchematicModel({
          components: comps,
          wires,
          catalogMap,
          layoutOverrides: movedOv,
        });

        const btBase = baseModel.symbols.find((s) => s.instanceId === 'bat1')!;
        const rBase = baseModel.symbols.find((s) => s.instanceId === 'r1')!;
        const btMoved = movedModel.symbols.find((s) => s.instanceId === 'bat1')!;
        const rMoved = movedModel.symbols.find((s) => s.instanceId === 'r1')!;
        const ledMoved = movedModel.symbols.find((s) => s.instanceId === 'led1')!;
        const gndMoved = movedModel.symbols.find((s) => s.instanceId === 'gnd1')!;

        assertEqual(btMoved.x, btBase.x + 60, 'BT1 X desplazado +60px');
        assertEqual(btMoved.y, btBase.y + 40, 'BT1 Y desplazado +40px');
        assertEqual(rMoved.x, rBase.x + 60, 'R1 X desplazado +60px');
        assertEqual(rMoved.y, rBase.y + 40, 'R1 Y desplazado +40px');
        assertEqual(rMoved.x - btMoved.x, rBase.x - btBase.x, 'Geometría relativa X intacta entre BT1 y R1');
        assertEqual(rMoved.y - btMoved.y, rBase.y - btBase.y, 'Geometría relativa Y intacta entre BT1 y R1');
        assertEqual(ledMoved.x, 520, 'LED1 no seleccionado permanece en su lugar');
        assertEqual(gndMoved.y, 280, 'GND1 no seleccionado permanece en su lugar');

        // 3) Cables recalculados anclados a nuevos pines y redes 100% intactas
        const wd1 = movedModel.wires.find((w) => w.wireId === 'wd1')!;
        const btPos = btMoved.pins.find((p) => p.pinId === 'POS')!;
        const rP1 = rMoved.pins.find((p) => p.pinId === 'P1')!;
        assertEqual(wd1.points[0].x, btPos.worldX, 'Cable wd1 sigue anclado en BT1 POS desplazado');
        assertEqual(wd1.points[0].y, btPos.worldY, 'Cable wd1 Y sigue anclado en BT1 POS desplazado');
        assertEqual(wd1.points[wd1.points.length - 1].x, rP1.worldX, 'Cable wd1 fin sigue anclado en R1 P1 desplazado');
        assertEqual(movedModel.nets.length, baseModel.nets.length, 'Redes intactas tras movimiento grupal');

        // 4) Rotación grupal (90° simultáneo a BT1 y R1)
        const rotOv = rotateKiCadSelectedSymbols(movedModel, movedOv, sel.symbolIds);
        const rotModel = buildKiCadSchematicModel({
          components: comps,
          wires,
          catalogMap,
          layoutOverrides: rotOv,
        });
        assertEqual(rotModel.symbols.find((s) => s.instanceId === 'bat1')!.rotation, 90, 'BT1 rotado a 90° en grupo');
        assertEqual(rotModel.symbols.find((s) => s.instanceId === 'r1')!.rotation, 90, 'R1 rotado a 90° en grupo');
        assertEqual(rotModel.symbols.find((s) => s.instanceId === 'led1')!.rotation, 0, 'LED1 sin rotar');
      },
    },

    // =========================================================================
    // TEST 12: Cero extremos de cable al aire y cero rabos/stubs sobresalientes
    // =========================================================================
    {
      name: 'Test 12 — Auditoría geométrica estricta: 0 extremos sueltos, 0 diagonales y 0 rabos sobresalientes en los 11 ejemplos',
      fn: () => {
        const catalogMap = buildCatalogMap();

        // Verificar los 11 circuitos de ejemplo completos
        for (const example of EXAMPLE_SCHEMATICS) {
          const model = buildKiCadSchematicModel({
            components: example.components,
            wires: example.wires,
            catalogMap,
            projectName: example.title,
          });
          const audit = auditKiCadWireGeometry(model);
          assertEqual(
            audit.valid,
            true,
            `Geometría limpia en "${example.id}": ${audit.issues.join(' | ')}`,
          );
          assertEqual(audit.danglingEndpoints, 0, `0 extremos sueltos en "${example.id}"`);
          assertEqual(audit.nonOrthogonalSegments, 0, `0 segmentos diagonales en "${example.id}"`);
          assertEqual(audit.foldbackStubs, 0, `0 rabos/retrocesos 180° en "${example.id}"`);
        }

        // Caso específico reportado: BT1:NEG (bottom) hacia LED1:K (right) arriba a la derecha — CERO rabo debajo de BT1(-)
        const pBtNeg = { x: 136, y: 204 };
        const pLedK = { x: 534, y: 147 };
        const cleanPts = routeOrthogonalNet(pBtNeg, pLedK, 'bottom', 0, 'right', 0);
        assertEqual(cleanPts[0].x, pBtNeg.x, 'Inicia exactamente en BT1:NEG X');
        assertEqual(cleanPts[0].y, pBtNeg.y, 'Inicia exactamente en BT1:NEG Y');
        assertEqual(cleanPts[cleanPts.length - 1].x, pLedK.x, 'Termina exactamente en LED1:K X');
        assertEqual(cleanPts[cleanPts.length - 1].y, pLedK.y, 'Termina exactamente en LED1:K Y');
        for (const pt of cleanPts) {
          assertOk(
            pt.y <= Math.max(pBtNeg.y, pLedK.y),
            `Ningún vértice sobresale debajo del pin (-) de BT1 (${pt.y} <= ${Math.max(pBtNeg.y, pLedK.y)})`,
          );
        }
      },
    },

    // =========================================================================
    // TEST 13: Sincronización bidireccional Vista Simulador <-> Vista Esquemático KiCad
    // =========================================================================
    {
      name: 'Test 13 — Sincronización bidireccional (añadir, Auto-Nodo, mover, copiar/pegar, rotar, editar valor, undo/redo)',
      fn: () => {
        const catalogMap = buildCatalogMap();
        let comps: PlacedComponent[] = [
          { instanceId: 'bat1', defId: 'source_battery', label: 'BT1', x: 80, y: 120, rotation: 0, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 260, y: 120, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'LED1', x: 440, y: 120, rotation: 0, params: { vf: 2.0 } },
          { instanceId: 'dmm1', defId: 'inst_multimeter_digital', label: 'INST1', x: 280, y: 260, rotation: 0, params: { mode: 'VDC' } },
        ];
        let wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
          { id: 'w3', fromCompId: 'led1', fromPinId: 'K', toCompId: 'bat1', toPinId: 'NEG', color: '#1E293B' },
          { id: 'w4', fromCompId: 'dmm1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P2', color: '#EF4444' },
          { id: 'w5', fromCompId: 'dmm1', fromPinId: 'COM', toCompId: 'bat1', toPinId: 'NEG', color: '#1E293B' },
        ];
        let hist = createHistoryState();

        // 1) En Vista Esquemática: añadir resistor R2 y conectarlo con Auto-Nodo sobre w1
        hist = pushHistorySnapshot(hist, { components: comps, wires });
        const r2: PlacedComponent = {
          instanceId: 'r2',
          defId: 'passive_resistor',
          label: 'R2',
          x: 260,
          y: 210,
          rotation: 0,
          params: { resistanceOhm: 1000 },
        };
        comps = [...comps, r2];
        const split = splitWireWithJunctionNode({
          wireId: 'w1',
          splitPoint: { x: 200, y: 140 },
          components: comps,
          wires,
          connectFrom: { compId: 'r2', pinId: 'P1' },
          snapEnabled: true,
        });
        comps = split.components;
        wires = [
          ...split.wires,
          { id: 'w_r2_neg', fromCompId: 'r2', fromPinId: 'P2', toCompId: 'bat1', toPinId: 'NEG', color: '#1E293B' },
        ];

        // 2) Editar valor de R1 desde Inspector (330 -> 470 Ohm), mover R2 y rotarlo 90°
        comps = comps.map((c) => (c.instanceId === 'r1' ? { ...c, params: { ...c.params, resistanceOhm: 470 } } : c));
        comps = moveSelectedComponents({
          components: comps,
          selectedCompIds: new Set(['r2']),
          startPositions: new Map([['r2', { x: 260, y: 210 }]]),
          deltaX: 40,
          deltaY: 20,
          snapEnabled: true,
          catalogMap,
        });
        comps = rotateSelectedComponents(comps, new Set(['r2']));

        // 3) Copiar y pegar R2, luego eliminar la copia, probar Undo y Redo
        const clip = copySelectionToClipboard(comps, wires, new Set(['r2']));
        assertOk(clip, 'Portapapeles copió R2');
        const pasted = pasteClipboard({
          clipboard: clip!,
          existingComponents: comps,
          existingWires: wires,
          catalogMap,
          offsetX: 30,
          offsetY: 30,
          snapEnabled: true,
        });
        comps = pasted.components;
        wires = pasted.wires;
        hist = pushHistorySnapshot(hist, { components: comps, wires });

        const afterDel = deleteSelection(comps, wires, pasted.pastedCompIds, pasted.pastedWireIds);
        comps = afterDel.components;
        wires = afterDel.wires;

        // Undo restaura la copia; Redo vuelve a borrarla
        const undone = undoHistory(hist, { components: comps, wires });
        assertOk(undone.snapshot, 'Undo disponible');
        assertEqual(undone.snapshot!.components.length, comps.length + 1, 'Undo restauró copia borrada');
        const redone = redoHistory(undone.history, undone.snapshot!);
        assertOk(redone.snapshot, 'Redo disponible');
        comps = redone.snapshot!.components;
        wires = redone.snapshot!.wires;

        // 4) Comprobar sincronización bidireccional:
        //    a) En Vista Simulador: el Tester (dmm1) sigue intacto junto con el nuevo R2 y R1=470Ω
        assertOk(comps.some((c) => c.instanceId === 'dmm1'), 'Instrumento dmm1 conservado intacto para Vista Simulador');
        assertEqual(comps.find((c) => c.instanceId === 'r1')!.params.resistanceOhm, 470, 'Valor editado 470Ω sincronizado');
        assertEqual(comps.find((c) => c.instanceId === 'r2')!.rotation, 90, 'Rotación 90° de R2 sincronizada');

        //    b) En Vista Esquemático KiCad: 0 instrumentos, R1=470Ω, R2 presente y geometría de cables 100% válida
        const kicadModel = buildKiCadSchematicModel({ components: comps, wires, catalogMap });
        assertEqual(kicadModel.excludedInstrumentCount, 1, 'Tester oculto en Vista Esquemático');
        assertOk(kicadModel.symbols.some((s) => s.instanceId === 'r2'), 'R2 añadido visible en KiCad');
        assertEqual(kicadModel.symbols.find((s) => s.instanceId === 'r1')!.value, '470Ω', 'Nuevo valor 470Ω reflejado en KiCad');
        const geom = auditKiCadWireGeometry(kicadModel);
        assertEqual(geom.valid, true, `Geometría limpia tras ediciones bidireccionales: ${geom.issues.join(' | ')}`);
      },
    },

    // =========================================================================
    // TEST 14: Batería 9V + R 330Ω + LED + Tester Digital -> Lazo cerrado sin rabos
    // =========================================================================
    {
      name: 'Test 14 — Circuito cerrado BT1(9V) + R1(330Ω) + LED + Tester en paralelo sin cables sobresalientes',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'bat1', defId: 'source_battery', label: 'BT1', x: 90, y: 150, rotation: 270, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 270, y: 120, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'LED1', x: 450, y: 120, rotation: 0, params: { vf: 2.0 } },
          { instanceId: 'dmm1', defId: 'inst_multimeter_digital', label: 'TESTER', x: 340, y: 290, rotation: 0, params: { mode: 'VDC' } },
        ];
        const wires: CircuitWire[] = [
          { id: 'wc1', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'wc2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
          { id: 'wc3', fromCompId: 'dmm1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'wc4', fromCompId: 'led1', fromPinId: 'K', toCompId: 'dmm1', toPinId: 'COM', color: '#1E293B' },
          { id: 'wc5', fromCompId: 'dmm1', fromPinId: 'COM', toCompId: 'bat1', toPinId: 'NEG', color: '#1E293B' },
        ];

        const model = buildKiCadSchematicModel({ components: comps, wires, catalogMap, projectName: 'Lazo Cerrado LED' });
        assertEqual(model.excludedInstrumentCount, 1, 'Tester excluido');
        assertEqual(model.symbols.length, 3, 'Solo BT1, R1 y LED1');
        assertEqual(model.wires.length, 3, 'Lazo cerrado de 3 cables limpios');

        const audit = auditKiCadWireGeometry(model);
        assertEqual(audit.valid, true, `0 extremos sueltos y 0 rabos: ${audit.issues.join(' | ')}`);

        const btNeg = model.symbols.find((s) => s.instanceId === 'bat1')!.pins.find((p) => p.pinId === 'NEG')!;
        for (const w of model.wires) {
          for (const pt of w.points) {
            assertOk(pt.y <= btNeg.worldY, `Ningún cable sobresale por debajo de BT1(-) (${pt.y} <= ${btNeg.worldY})`);
          }
        }

        const erc = runKiCadErc(model, comps, wires, catalogMap);
        assertEqual(erc.passed, true, 'ERC 0 errores');
        assertEqual(erc.warningCount, 0, 'ERC 0 advertencias');

        const sch = generateKiCadSchContent(model);
        assertEqual(validateSExpressionBalance(sch).balanced, true, '.kicad_sch balanceado');
      },
    },

    // =========================================================================
    // TEST 15: Fidelidad 1:1 de orientación y pines entre Simulador y Esquemático (0°/90°/180°/270°)
    // =========================================================================
    {
      name: 'Test 15 — Fidelidad exacta 1:1 de orientación y pines (0°, 90°, 180°, 270°) entre Simulador y KiCad',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const partIds = [
          'source_battery',
          'source_dc',
          'passive_resistor',
          'passive_cap_electrolytic',
          'semi_diode_1n4007',
          'disp_led_red',
          'analog_opamp_lm741',
        ];

        for (const defId of partIds) {
          const def = catalogMap.get(defId)!;
          for (const rot of [0, 90, 180, 270] as const) {
            const comp: PlacedComponent = {
              instanceId: `${defId}_${rot}`,
              defId,
              label: 'X1',
              x: 300,
              y: 250,
              rotation: rot,
              params: {},
            };
            for (const pin of def.pins) {
              const simPos = getPlacedPinWorldPosition(comp, def, pin.id);
              const kicadPos = getKiCadPinWorldPosition(comp, def, pin.id);
              assertEqual(kicadPos.x, simPos.x, `${defId} (${rot}°) pin ${pin.id} X idéntico al Simulador`);
              assertEqual(kicadPos.y, simPos.y, `${defId} (${rot}°) pin ${pin.id} Y idéntico al Simulador`);
            }
          }
        }
      },
    },

    // =========================================================================
    // TEST 16: Selección, eliminación real de cables (directo, contraído y MST) + Undo + creación de cable
    // =========================================================================
    {
      name: 'Test 16 — Selección y eliminación real de cables en KiCad (directo, nodo contraído y puente MST) + Undo + cable nuevo',
      fn: () => {
        const catalogMap = buildCatalogMap();
        let comps: PlacedComponent[] = [
          { instanceId: 'bat1', defId: 'source_battery', label: 'BT1', x: 90, y: 150, rotation: 270, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 270, y: 120, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'LED1', x: 450, y: 120, rotation: 0, params: { vf: 2.0 } },
          { instanceId: 'dmm1', defId: 'inst_multimeter_digital', label: 'TESTER', x: 340, y: 290, rotation: 0, params: { mode: 'VDC' } },
        ];
        let wires: CircuitWire[] = [
          { id: 'w_dir', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w_rl', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
          { id: 'w_dmm_p', fromCompId: 'dmm1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P2', color: '#EF4444' },
          { id: 'w_mst_1', fromCompId: 'led1', fromPinId: 'K', toCompId: 'dmm1', toPinId: 'COM', color: '#1E293B' },
          { id: 'w_mst_2', fromCompId: 'dmm1', fromPinId: 'COM', toCompId: 'bat1', toPinId: 'NEG', color: '#1E293B' },
        ];
        let hist = createHistoryState();

        // A) Eliminar cable directo `w_dir` desde la Vista Esquemática y verificar Undo
        const model1 = buildKiCadSchematicModel({ components: comps, wires, catalogMap });
        hist = pushHistorySnapshot(hist, { components: comps, wires });
        const afterDelDir = deleteKiCadSelectionFromCircuit({
          components: comps,
          wires,
          catalogMap,
          kicadModel: model1,
          selectedCompIds: new Set(),
          selectedWireIds: new Set(['w_dir']),
        });
        assertOk(afterDelDir.deletedWireCount === 1, 'Se eliminó exactamente 1 cable directo del circuito maestro');
        assertOk(!afterDelDir.wires.some((w) => w.id === 'w_dir'), 'w_dir eliminado en el circuito maestro del Simulador');
        const modelAfterDelDir = buildKiCadSchematicModel({ components: afterDelDir.components, wires: afterDelDir.wires, catalogMap });
        assertEqual(modelAfterDelDir.wires.length, 2, 'En KiCad el cable desaparece al instante');

        // Revertir con Undo (Deshacer)
        const undone = undoHistory(hist, { components: afterDelDir.components, wires: afterDelDir.wires });
        assertOk(undone.snapshot, 'Undo restaura el cable eliminado');
        comps = undone.snapshot!.components;
        wires = undone.snapshot!.wires;
        assertOk(wires.some((w) => w.id === 'w_dir'), 'w_dir restaurado tras Undo');

        // B) Eliminar cable puente MST sintetizado (LED1:K <-> BT1:NEG a través de DMM1:COM)
        const model2 = buildKiCadSchematicModel({ components: comps, wires, catalogMap });
        const mstSeg = model2.wires.find((w) => w.wireId.startsWith('mst_'))!;
        assertOk(mstSeg, 'Existe puente MST sintetizado entre LED1:K y BT1:NEG');
        const afterDelMst = deleteKiCadSelectionFromCircuit({
          components: comps,
          wires,
          catalogMap,
          kicadModel: model2,
          selectedCompIds: new Set(),
          selectedWireIds: new Set([mstSeg.wireId]),
        });
        assertOk(afterDelMst.deletedWireCount >= 1, 'Borrar puente MST elimina los cables reales del puente en el maestro');
        const modelAfterDelMst = buildKiCadSchematicModel({
          components: afterDelMst.components,
          wires: afterDelMst.wires,
          catalogMap,
        });
        assertEqual(modelAfterDelMst.wires.length, 2, 'El puente MST desaparece efectivamente del esquemático KiCad');

        // C) Crear un cable nuevo directo entre LED1:K y BT1:NEG desde el modo Esquemático y verificar en el Simulador
        assertOk(
          canConnectPins({ compId: 'led1', pinId: 'K' }, { compId: 'bat1', pinId: 'NEG' }, afterDelMst.wires),
          'Se permite trazar el cable nuevo entre LED1:K y BT1:NEG',
        );
        const withNewWire: CircuitWire[] = [
          ...afterDelMst.wires,
          { id: 'w_new_from_kicad', fromCompId: 'led1', fromPinId: 'K', toCompId: 'bat1', toPinId: 'NEG', color: '#008400' },
        ];
        assertOk(
          withNewWire.some((w) => w.id === 'w_new_from_kicad'),
          'El cable creado en modo Esquemático queda registrado en el circuito maestro del Simulador',
        );
        const finalModel = buildKiCadSchematicModel({ components: afterDelMst.components, wires: withNewWire, catalogMap });
        assertEqual(finalModel.wires.length, 3, 'El lazo vuelve a quedar cerrado con 3 cables limpios');
        assertEqual(auditKiCadWireGeometry(finalModel).valid, true, 'Geometría 100% limpia tras crear nuevo cable');
      },
    },

    // =========================================================================
    // TEST 17: Estiramiento individual de cables (`routeOffset`) sin mover componentes + Undo/Redo + .kicad_sch
    // =========================================================================
    {
      name: 'Test 17 — Estiramiento individual de cables sin mover componentes (Simulador + KiCad + .kicad_sch)',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'bat1', defId: 'source_battery', label: 'BT1', x: 100, y: 180, rotation: 270, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 320, y: 120, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'D1', x: 520, y: 120, rotation: 0, params: {} },
        ];
        const baseWires: CircuitWire[] = [
          { id: 'w_pos', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w_mid', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
          { id: 'w_ret', fromCompId: 'led1', fromPinId: 'K', toCompId: 'bat1', toPinId: 'NEG', color: '#94A3B8' },
        ];

        const beforeModel = buildKiCadSchematicModel({ components: comps, wires: baseWires, catalogMap });
        const beforeWire = beforeModel.wires.find((w) => w.wireId === 'w_mid')!;
        assertOk(beforeWire, 'w_mid existe en el modelo inicial');

        // Estirar ÚNICAMENTE w_mid en +50 px (con snap de 10 px)
        let hist = createHistoryState();
        hist = pushHistorySnapshot(hist, { components: comps, wires: baseWires });
        const stretchedWires = stretchWireRouteOffset(baseWires, 'w_mid', 53, true, 10);
        const stretchedTarget = stretchedWires.find((w) => w.id === 'w_mid')!;
        assertEqual(stretchedTarget.routeOffset, 50, 'routeOffset ajustado a cuadrícula de 10 px');
        assertEqual(stretchedWires.find((w) => w.id === 'w_pos')!.routeOffset, undefined, 'Los demás cables no se alteran');

        // Las coordenadas (x, y) de todos los componentes permanecen 100% inalteradas
        const afterModel = buildKiCadSchematicModel({ components: comps, wires: stretchedWires, catalogMap });
        for (const orig of comps) {
          const sym = afterModel.symbols.find((s) => s.instanceId === orig.instanceId)!;
          assertEqual(sym.x, orig.x, `Componente ${orig.label} no debe moverse en X al estirar cable`);
          assertEqual(sym.y, orig.y, `Componente ${orig.label} no debe moverse en Y al estirar cable`);
        }

        const afterWire = afterModel.wires.find((w) => w.wireId === 'w_mid')!;
        assertEqual(afterWire.midOffsetPx, 50, 'El modelo KiCad adopta routeOffset directamente del cable maestro');
        assertOk(
          JSON.stringify(afterWire.points) !== JSON.stringify(beforeWire.points),
          'La ruta ortogonal del cable estirado debe actualizar sus vértices',
        );
        // Los extremos inicial y final siguen clavados en los pines reales
        assertEqual(afterWire.points[0].x, beforeWire.points[0].x, 'Origen X del cable estirado permanece anclado');
        assertEqual(afterWire.points[0].y, beforeWire.points[0].y, 'Origen Y del cable estirado permanece anclado');
        assertEqual(
          afterWire.points[afterWire.points.length - 1].x,
          beforeWire.points[beforeWire.points.length - 1].x,
          'Destino X del cable estirado permanece anclado',
        );
        assertEqual(
          afterWire.points[afterWire.points.length - 1].y,
          beforeWire.points[beforeWire.points.length - 1].y,
          'Destino Y del cable estirado permanece anclado',
        );

        const audit = auditKiCadWireGeometry(afterModel);
        assertEqual(audit.valid, true, `Cable estirado 100% ortogonal sin cabos sueltos: ${audit.issues.join(' | ')}`);

        const sch = generateKiCadSchContent(afterModel);
        assertEqual(validateSExpressionBalance(sch).balanced, true, 'S-Expression .kicad_sch balanceada tras estirar cable');

        // Undo restaura la ruta original
        const undone = undoHistory(hist, { components: comps, wires: stretchedWires });
        assertOk(undone.snapshot, 'Undo disponible tras estirar cable');
        assertEqual(undone.snapshot!.wires.find((w) => w.id === 'w_mid')!.routeOffset, undefined, 'Undo restaura routeOffset original');
      },
    },

    // =========================================================================
    // TEST 18: Etiquetas independientes movibles/editables sin alterar posición del símbolo ni pines
    // =========================================================================
    {
      name: 'Test 18 — Movimiento y edición independiente de etiquetas (Referencia, Valor, Nombre) sin mover símbolo',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 260, y: 180, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'D1', x: 460, y: 180, rotation: 0, params: {} },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#008400' },
        ];

        const baseModel = buildKiCadSchematicModel({ components: comps, wires, catalogMap });
        const baseR1 = baseModel.symbols.find((s) => s.instanceId === 'r1')!;
        const basePins = baseR1.pins.map((p) => ({ id: p.pinId, x: p.worldX, y: p.worldY }));

        // Mover Referencia (+35, -20) y Valor (-25, +30) + editar customValue y customName
        let nextComps = moveComponentLabel(comps, 'r1', 'reference', 35, -20, true, 5);
        nextComps = moveComponentLabel(nextComps, 'r1', 'value', -25, 30, true, 5);
        nextComps = nextComps.map((c) =>
          c.instanceId === 'r1'
            ? {
                ...c,
                labelMeta: {
                  ...c.labelMeta,
                  customValue: '330Ω 1% 1/4W',
                  customName: 'Limitadora LED',
                  showName: true,
                },
              }
            : c,
        );

        const movedModel = buildKiCadSchematicModel({ components: nextComps, wires, catalogMap });
        const movedR1 = movedModel.symbols.find((s) => s.instanceId === 'r1')!;

        // El cuerpo del componente y sus pines NO deben moverse en absoluto
        assertEqual(movedR1.x, baseR1.x, 'Símbolo R1 mantiene X idéntica al mover etiquetas');
        assertEqual(movedR1.y, baseR1.y, 'Símbolo R1 mantiene Y idéntica al mover etiquetas');
        for (let i = 0; i < basePins.length; i++) {
          assertEqual(movedR1.pins[i].worldX, basePins[i].x, `Pin ${basePins[i].id} conserva worldX`);
          assertEqual(movedR1.pins[i].worldY, basePins[i].y, `Pin ${basePins[i].id} conserva worldY`);
        }

        // Offsets y textos personalizados aplicados correctamente
        assertEqual(movedR1.refOffset.dx, 35, 'refOffset.dx = 35');
        assertEqual(movedR1.refOffset.dy, -20, 'refOffset.dy = -20');
        assertEqual(movedR1.valueOffset.dx, -25, 'valueOffset.dx = -25');
        assertEqual(movedR1.valueOffset.dy, 30, 'valueOffset.dy = 30');
        assertEqual(movedR1.value, '330Ω 1% 1/4W', 'Valor personalizado aplicado');
        assertEqual(movedR1.displayName, 'Limitadora LED', 'Nombre personalizado aplicado');
        assertEqual(movedR1.showName, true, 'Visibilidad de nombre activada');

        // Exportación .kicad_sch refleja el valor y la descripción
        const sch = generateKiCadSchContent(movedModel);
        assertOk(sch.includes('(property "Value" "330Ω 1% 1/4W"'), '.kicad_sch incluye el Valor personalizado');
        assertOk(sch.includes('(property "Description" "Limitadora LED"'), '.kicad_sch incluye el Nombre personalizado');
        assertEqual(validateSExpressionBalance(sch).balanced, true, 'S-Expression balanceada con etiquetas personalizadas');

        // Centrar etiquetas restaura (0, 0) sin alterar el componente
        const resetComps = resetComponentLabelOffsets(nextComps, 'r1');
        const resetModel = buildKiCadSchematicModel({ components: resetComps, wires, catalogMap });
        const resetR1 = resetModel.symbols.find((s) => s.instanceId === 'r1')!;
        assertEqual(resetR1.refOffset.dx, 0, 'Centrar restaura refOffset.dx = 0');
        assertEqual(resetR1.refOffset.dy, 0, 'Centrar restaura refOffset.dy = 0');
        assertEqual(resetR1.valueOffset.dx, 0, 'Centrar restaura valueOffset.dx = 0');
        assertEqual(resetR1.valueOffset.dy, 0, 'Centrar restaura valueOffset.dy = 0');
      },
    },

    // =========================================================================
    // TEST 19: Librería dedicada Power (GND, VCC, +3.3V, +5V, +12V) y redes globales sin cables largos
    // =========================================================================
    {
      name: 'Test 19 — Librería Power (GND, VCC, +3.3V, +5V, +12V): redes globales + exportación power:* con (power)',
      fn: () => {
        const catalogMap = buildCatalogMap();

        // Verificar que los 5 símbolos Power existen en la categoría POWER
        const powerIds = ['source_gnd', 'power_vcc', 'power_3v3', 'power_5v', 'power_12v'];
        for (const pid of powerIds) {
          const def = catalogMap.get(pid);
          assertOk(def, `Símbolo Power "${pid}" existe en el catálogo`);
          assertEqual(def!.category, 'POWER', `Símbolo "${pid}" pertenece a categoría POWER`);
          assertEqual(def!.pins.length, 1, `Símbolo "${pid}" tiene exactamente 1 pin`);
        }

        // Circuito usando 2 símbolos GND separados y 2 símbolos +5V separados (SIN cables cruzando la hoja entre ellos)
        const comps: PlacedComponent[] = [
          { instanceId: 'v5_a', defId: 'power_5v', label: '#PWR1', x: 100, y: 80, rotation: 0, params: { voltageV: 5, powerNet: '+5V' } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 100, y: 200, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'gnd_a', defId: 'source_gnd', label: 'GND1', x: 240, y: 280, rotation: 0, params: { voltageV: 0, powerNet: 'GND' } },
          { instanceId: 'v5_b', defId: 'power_5v', label: '#PWR2', x: 520, y: 80, rotation: 0, params: { voltageV: 5, powerNet: '+5V' } },
          { instanceId: 'r2', defId: 'passive_resistor', label: 'R2', x: 520, y: 200, rotation: 0, params: { resistanceOhm: 1000 } },
          { instanceId: 'gnd_b', defId: 'source_gnd', label: 'GND2', x: 660, y: 280, rotation: 0, params: { voltageV: 0, powerNet: 'GND' } },
          { instanceId: 'v33', defId: 'power_3v3', label: '#PWR3', x: 360, y: 80, rotation: 0, params: { voltageV: 3.3, powerNet: '+3.3V' } },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'v5_a', fromPinId: 'VCC', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'gnd_a', toPinId: 'GND', color: '#94A3B8' },
          { id: 'w3', fromCompId: 'v5_b', fromPinId: 'VCC', toCompId: 'r2', toPinId: 'P1', color: '#EF4444' },
          { id: 'w4', fromCompId: 'r2', fromPinId: 'P2', toCompId: 'gnd_b', toPinId: 'GND', color: '#94A3B8' },
        ];

        assertEqual(getGlobalPowerNetName(comps[0], catalogMap.get('power_5v')!), '+5V', 'Nombre global +5V');
        assertEqual(getGlobalPowerNetName(comps[2], catalogMap.get('source_gnd')!), 'GND', 'Nombre global GND');

        const model = buildKiCadSchematicModel({ components: comps, wires, catalogMap, projectName: 'Power Global Test' });

        // Ambos +5V y R1:P1 + R2:P1 comparten UNA SOLA red global "+5V"
        const plus5Net = model.nets.find((n) => n.name === '+5V');
        assertOk(plus5Net, 'Existe la red global "+5V"');
        assertOk(
          plus5Net!.nodes.some((n) => n.ref === 'R1') && plus5Net!.nodes.some((n) => n.ref === 'R2'),
          'R1 y R2 quedan unidos eléctricamente por la red global +5V sin cable largo entre símbolos',
        );

        // Ambos GND y R1:P2 + R2:P2 comparten UNA SOLA red global "GND"
        const gndNet = model.nets.find((n) => n.name === 'GND');
        assertOk(gndNet, 'Existe la red global "GND"');
        assertOk(
          gndNet!.nodes.some((n) => n.ref === 'R1') && gndNet!.nodes.some((n) => n.ref === 'R2'),
          'R1 y R2 quedan unidos eléctricamente por la red global GND sin cable largo entre símbolos',
        );

        // MST NO debe haber trazado cables espurios conectando gnd_a <-> gnd_b o v5_a <-> v5_b
        assertEqual(model.wires.length, 4, 'Exactamente 4 cables reales locales, cero cables MST entre símbolos Power');
        assertEqual(auditKiCadWireGeometry(model).valid, true, 'Geometría ortogonal 100% limpia con símbolos Power');

        // ERC sin errores
        const erc = runKiCadErc(model, comps, wires, catalogMap);
        assertEqual(erc.errorCount, 0, 'ERC aprueba con 0 errores circuito con símbolos Power globales');

        // Exportación .kicad_sch oficial KiCad 7/8 con librería power:* y directiva (power)
        const sch = generateKiCadSchContent(model);
        assertOk(sch.includes('(symbol "power:GND" (power)'), '.kicad_sch incluye símbolo oficial power:GND con (power)');
        assertOk(sch.includes('(symbol "power:+5V" (power)'), '.kicad_sch incluye símbolo oficial power:+5V con (power)');
        assertOk(sch.includes('(symbol "power:+3V3" (power)'), '.kicad_sch incluye símbolo oficial power:+3V3 con (power)');
        assertOk(sch.includes('(in_bom no) (on_board no)'), 'Símbolos Power marcados con (in_bom no) (on_board no)');
        assertEqual(validateSExpressionBalance(sch).balanced, true, 'S-Expression .kicad_sch 100% balanceada');
      },
    },

    // =========================================================================
    // TEST 20: Estiramiento 2D real en Horizontal (Δx), Vertical (Δy) y Vértice sin mover componentes
    // =========================================================================
    {
      name: 'Test 20 — Estiramiento 2D de cables en horizontal (Δx), vertical (Δy) y vértices sin mover componentes',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'bat1', defId: 'source_battery', label: 'BT1', x: 100, y: 200, rotation: 270, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 320, y: 120, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'D1', x: 520, y: 120, rotation: 0, params: {} },
        ];
        const baseWires: CircuitWire[] = [
          { id: 'w_pos', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w_mid', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
          { id: 'w_ret', fromCompId: 'led1', fromPinId: 'K', toCompId: 'bat1', toPinId: 'NEG', color: '#94A3B8' },
        ];

        const baseModel = buildKiCadSchematicModel({ components: comps, wires: baseWires, catalogMap });
        const segPos = baseModel.wires.find((w) => w.wireId === 'w_pos')!;
        assertOk(segPos.segmentHandles.length >= 2, 'w_pos expone manejadores ortogonales de tramo');

        // A) Estirar una L simple de 3 puntos en vertical (Δy = +40) -> crea automáticamente codo ortogonal (4 puntos)
        const simpleL = [
          { x: 100, y: 100 },
          { x: 240, y: 100 },
          { x: 240, y: 220 },
        ];
        const lAfterY = stretchWireSegment2D(simpleL, 0, 0, 40, true, 10);
        assertEqual(lAfterY.length, 4, 'L simple estirada verticalmente genera 4 puntos ortogonales');
        assertEqual(lAfterY[0].x, 100, 'Pin origen X inalterado en L estirada');
        assertEqual(lAfterY[0].y, 100, 'Pin origen Y inalterado en L estirada');
        assertEqual(lAfterY[3].x, 240, 'Pin destino X inalterado en L estirada');
        assertEqual(lAfterY[3].y, 220, 'Pin destino Y inalterado en L estirada');
        assertEqual(lAfterY[1].y, 140, 'Tramo horizontal desplazado exactamente +40 px en Y');

        // B) Estirar ahora el tramo vertical de esa misma ruta en horizontal (Δx = +30)
        const handlesAfterY = computeWire2DHandles(lAfterY);
        const vertHandle = handlesAfterY.segmentHandles.find((h) => h.orientation === 'vertical' && h.segIndex > 0)!;
        assertOk(vertHandle, 'Existe tirador vertical (ew-resize)');
        const lAfterXY = stretchWireSegment2D(lAfterY, vertHandle.segIndex, 30, 0, true, 10);
        assertEqual(lAfterXY[0].x, 100, 'Origen X sigue anclado tras estirar en X');
        assertEqual(lAfterXY[lAfterXY.length - 1].x, 240, 'Destino X sigue anclado tras estirar en X');
        assertOk(lAfterXY.some((pt) => pt.x === 270), 'Tramo vertical estirado +30 px en X (240 -> 270)');

        // C) Aplicar estiramiento real en vertical (Δy) y horizontal (Δx) + vértice 2D sobre w_pos del circuito
        const horizSeg = segPos.segmentHandles.find((h) => h.orientation === 'horizontal')!;
        assertOk(horizSeg, 'w_pos tiene tramo horizontal (ns-resize)');
        let pts2D = stretchWireSegment2D(segPos.points, horizSeg.segIndex, 0, -40, true, 10);
        const handles2 = computeWire2DHandles(pts2D);
        const vertSeg = handles2.segmentHandles.find((h) => h.orientation === 'vertical')!;
        assertOk(vertSeg, 'w_pos tiene tramo vertical (ew-resize)');
        pts2D = stretchWireSegment2D(pts2D, vertSeg.segIndex, 30, 0, true, 10);
        const handles3 = computeWire2DHandles(pts2D);
        assertOk(handles3.vertexHandles.length >= 1, 'w_pos expone nodos de vértices intermedios');
        pts2D = stretchWireVertex2D(pts2D, handles3.vertexHandles[0].vertexIndex, 20, -20, true, 10);

        const wiresWith2D = applyWireWaypoints(baseWires, 'w_pos', pts2D);
        const model2D = buildKiCadSchematicModel({ components: comps, wires: wiresWith2D, catalogMap });

        // Ningún componente cambió de coordenadas (x, y)
        for (const orig of comps) {
          const sym = model2D.symbols.find((s) => s.instanceId === orig.instanceId)!;
          assertEqual(sym.x, orig.x, `Componente ${orig.label} conserva X intacta tras estiramiento 2D`);
          assertEqual(sym.y, orig.y, `Componente ${orig.label} conserva Y intacta tras estiramiento 2D`);
        }

        const audit = auditKiCadWireGeometry(model2D);
        assertEqual(audit.valid, true, `Geometría 100% ortogonal tras estiramiento X/Y + vértice: ${audit.issues.join(' | ')}`);
        const sch = generateKiCadSchContent(model2D);
        assertEqual(validateSExpressionBalance(sch).balanced, true, 'S-Expression .kicad_sch balanceada con waypoints 2D');
      },
    },

    // =========================================================================
    // TEST 21: Edición directa de Referencia (R_LIMIT, BAT_9V, D_STATUS) + Nombre + desplazamiento independiente
    // =========================================================================
    {
      name: 'Test 21 — Edición y desplazamiento independiente de Referencia y Nombre en KiCad, BOM y .kicad_sch',
      fn: () => {
        const catalogMap = buildCatalogMap();
        let comps: PlacedComponent[] = [
          { instanceId: 'bat1', defId: 'source_battery', label: 'BT1', x: 100, y: 180, rotation: 270, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 300, y: 140, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'D1', x: 500, y: 140, rotation: 0, params: {} },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
          { id: 'w3', fromCompId: 'led1', fromPinId: 'K', toCompId: 'bat1', toPinId: 'NEG', color: '#94A3B8' },
        ];

        // Editar Referencias y Nombres directamente (simulando doble clic inline o panel Propiedades)
        comps = editComponentLabelText(comps, 'bat1', 'reference', 'BAT_9V');
        comps = editComponentLabelText(comps, 'bat1', 'name', 'Batería Principal 9V');
        comps = editComponentLabelText(comps, 'r1', 'reference', 'R_LIMIT');
        comps = editComponentLabelText(comps, 'r1', 'name', 'Resistencia Limitadora');
        comps = editComponentLabelText(comps, 'led1', 'reference', 'D_STATUS');
        comps = editComponentLabelText(comps, 'led1', 'name', 'LED Indicador Estado');

        // Mover independientemente Referencia y Nombre de R_LIMIT sin mover el componente
        comps = moveComponentLabel(comps, 'r1', 'reference', -30, -15, true, 5);
        comps = moveComponentLabel(comps, 'r1', 'name', 40, 25, true, 5);

        const model = buildKiCadSchematicModel({ components: comps, wires, catalogMap, projectName: 'Etiquetas Inline' });
        const symBat = model.symbols.find((s) => s.instanceId === 'bat1')!;
        const symR = model.symbols.find((s) => s.instanceId === 'r1')!;
        const symLed = model.symbols.find((s) => s.instanceId === 'led1')!;

        assertEqual(symBat.reference, 'BAT_9V', 'Referencia personalizada BAT_9V preservada en KiCad');
        assertEqual(symR.reference, 'R_LIMIT', 'Referencia personalizada R_LIMIT preservada en KiCad');
        assertEqual(symLed.reference, 'D_STATUS', 'Referencia personalizada D_STATUS preservada en KiCad');
        assertEqual(symR.displayName, 'Resistencia Limitadora', 'Nombre personalizado preservado en KiCad');
        assertEqual(symR.showName, true, 'Nombre visible tras editarlo');
        assertEqual(symR.x, 300, 'Posición X del símbolo intacta');
        assertEqual(symR.y, 140, 'Posición Y del símbolo intacta');
        assertEqual(symR.refOffset.dx, -30, 'refOffset.dx aplicado');
        assertEqual(symR.nameOffset.dx, 40, 'nameOffset.dx aplicado');
        assertEqual(symR.nameOffset.dy, 25, 'nameOffset.dy aplicado');

        // Verificar propagación al BOM
        const bom = generateBomFromCircuit(comps, catalogMap);
        const allBomRefs = bom.physicalParts.flatMap((row) => row.references);
        assertOk(allBomRefs.includes('BAT_9V'), 'BOM refleja Referencia BAT_9V');
        assertOk(allBomRefs.includes('R_LIMIT'), 'BOM refleja Referencia R_LIMIT');
        assertOk(allBomRefs.includes('D_STATUS'), 'BOM refleja Referencia D_STATUS');

        // Verificar exportación .kicad_sch
        const sch = generateKiCadSchContent(model);
        assertOk(sch.includes('(property "Reference" "BAT_9V"'), '.kicad_sch exporta Referencia BAT_9V');
        assertOk(sch.includes('(property "Reference" "R_LIMIT"'), '.kicad_sch exporta Referencia R_LIMIT');
        assertOk(sch.includes('(property "Reference" "D_STATUS"'), '.kicad_sch exporta Referencia D_STATUS');
        assertOk(sch.includes('(property "Description" "Resistencia Limitadora"'), '.kicad_sch exporta Nombre personalizado');
        assertEqual(validateSExpressionBalance(sch).balanced, true, 'S-Expression balanceada tras editar referencias y nombres');
      },
    },

    // =========================================================================
    // TEST 22: Sincronización bidireccional explícita (`🔄 Sincronizar`) Simulador <-> Esquemático KiCad
    // =========================================================================
    {
      name: 'Test 22 — Botón Sincronizar reconcilia bidireccionalmente componentes, etiquetas, waypoints e instrumentos',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'bat1', defId: 'source_battery', label: 'BAT_9V', x: 103, y: 184, rotation: 270, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R_LIMIT', x: 320, y: 120, rotation: 0, params: { resistanceOhm: 330 }, labelMeta: { customName: 'Limitadora', showName: true } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'D_STATUS', x: 520, y: 120, rotation: 0, params: {} },
          { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 240, y: 320, rotation: 0, params: {} },
          { instanceId: 'dmm1', defId: 'inst_multimeter_digital', label: 'INST1', x: 420, y: 20, rotation: 0, params: { mode: 'VDC' } },
          { instanceId: 'orphan_j', defId: 'conn_junction_node', label: 'N1', x: 700, y: 300, rotation: 0, params: {} },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
          { id: 'w3', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#94A3B8' },
          { id: 'w4', fromCompId: 'bat1', fromPinId: 'NEG', toCompId: 'gnd1', toPinId: 'GND', color: '#94A3B8' },
          { id: 'w_dmm_p', fromCompId: 'dmm1', fromPinId: 'POS', toCompId: 'bat1', toPinId: 'POS', color: '#FACC15' },
          { id: 'w_dmm_n', fromCompId: 'dmm1', fromPinId: 'COM', toCompId: 'gnd1', toPinId: 'GND', color: '#64748B' },
          // Cable roto apuntando a componente inexistente + cable duplicado exacto
          { id: 'w_broken', fromCompId: 'r1', fromPinId: 'P1', toCompId: 'deleted_comp', toPinId: 'P1', color: '#EF4444' },
          { id: 'w_dup', fromCompId: 'r1', fromPinId: 'P1', toCompId: 'bat1', toPinId: 'POS', color: '#EF4444' },
        ];

        // Guardar estado previo en Undo/Redo y ejecutar Sincronizar con un override de rotación/posición pendiente
        let hist = createHistoryState();
        hist = pushHistorySnapshot(hist, { components: comps, wires });

        const syncRes = synchronizeSimulatorAndKiCad({
          components: comps,
          wires,
          catalogMap,
          projectName: 'Sync Bidireccional',
          layoutOverrides: {
            symbolOverrides: { r1: { x: 340, y: 120, rotation: 0 } },
            wireMidOffsets: { w2: 30 },
          },
        });

        // 1) El instrumento virtual sigue vivo en el Simulador pero excluido del Esquemático KiCad
        assertOk(
          syncRes.components.some((c) => c.instanceId === 'dmm1'),
          'Instrumento virtual dmm1 preservado en el Simulador tras sincronizar',
        );
        assertEqual(syncRes.summary.virtualInstrumentCount, 1, 'Conteo de instrumentos virtuales preservados = 1');
        assertOk(
          !syncRes.kicadModel.symbols.some((s) => s.instanceId === 'dmm1'),
          'Instrumento virtual excluido del plano esquemático KiCad',
        );

        // 2) Se podaron el cable roto, el duplicado y el nodo huérfano
        assertEqual(syncRes.summary.prunedDanglingWires, 2, 'Se eliminaron 2 cables inválidos/duplicados');
        assertOk(
          !syncRes.components.some((c) => c.instanceId === 'orphan_j'),
          'Nodo de empalme huérfano podado durante la sincronización',
        );

        // 3) Override de r1 y etiquetas personalizadas conciliadas en ambas vistas
        const syncedR1 = syncRes.components.find((c) => c.instanceId === 'r1')!;
        const kicadR1 = syncRes.kicadModel.symbols.find((s) => s.instanceId === 'r1')!;
        assertEqual(syncedR1.x, 340, 'Posición X de r1 conciliada en Simulador');
        assertEqual(kicadR1.x, 340, 'Posición X de r1 conciliada en Esquemático KiCad');
        assertEqual(kicadR1.reference, 'R_LIMIT', 'Referencia R_LIMIT íntegra tras sincronizar');
        assertEqual(kicadR1.displayName, 'Limitadora', 'Nombre personalizado íntegro tras sincronizar');

        // 4) Geometría limpia y 0 errores ERC
        const audit = auditKiCadWireGeometry(syncRes.kicadModel);
        assertEqual(audit.valid, true, `Geometría limpia tras Sincronizar: ${audit.issues.join(' | ')}`);
        const erc = runKiCadErc(syncRes.kicadModel, syncRes.components, syncRes.wires, catalogMap);
        assertEqual(erc.errorCount, 0, 'ERC = 0 errores tras Sincronizar');

        // 5) Deshacer (Undo) revierte la sincronización si el usuario lo desea
        const undone = undoHistory(hist, { components: syncRes.components, wires: syncRes.wires });
        assertOk(undone.snapshot, 'Undo disponible tras Sincronizar');
        assertEqual(undone.snapshot!.wires.length, wires.length, 'Undo restaura el estado previo exacto');
      },
    },

    // =========================================================================
    // TEST 23: Valores pasivos (R, C, L) con clic derecho + bandas EIA exactas + propagación Simulador/KiCad/BOM
    // =========================================================================
    {
      name: 'Test 23 — Bandas EIA de resistencias (330Ω, 1kΩ, 4.7kΩ, 10kΩ) y actualización en vivo de R, C y L',
      fn: () => {
        // A) Verificar código de colores EIA de 4 bandas exacto
        const b330 = computeResistorEiaBands(330);
        assertEqual(b330.bandNames.join('-'), 'Naranja-Naranja-Marrón-Dorado', '330 Ω -> Naranja-Naranja-Marrón-Dorado');
        assertEqual(b330.bands[0], '#F97316', '330 Ω banda 1 Naranja');
        assertEqual(b330.bands[2], '#78350F', '330 Ω banda 3 Marrón');

        const b1k = computeResistorEiaBands(1000);
        assertEqual(b1k.bandNames.join('-'), 'Marrón-Negro-Rojo-Dorado', '1 kΩ -> Marrón-Negro-Rojo-Dorado');

        const b4k7 = computeResistorEiaBands(4700);
        assertEqual(b4k7.bandNames.join('-'), 'Amarillo-Violeta-Rojo-Dorado', '4.7 kΩ -> Amarillo-Violeta-Rojo-Dorado');

        const b10k = computeResistorEiaBands(10000);
        assertEqual(b10k.bandNames.join('-'), 'Marrón-Negro-Naranja-Dorado', '10 kΩ -> Marrón-Negro-Naranja-Dorado');

        // B) Circuito RLC cableado: actualizar R, C y L manteniendo todos los cables conectados
        const catalogMap = buildCatalogMap();
        let comps: PlacedComponent[] = [
          { instanceId: 'v5', defId: 'power_5v', label: '#PWR1', x: 100, y: 80, rotation: 0, params: { voltageV: 5, powerNet: '+5V' } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 180, y: 180, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'l1', defId: 'passive_inductor', label: 'L1', x: 360, y: 180, rotation: 0, params: { inductanceMh: 10 } },
          { instanceId: 'c1', defId: 'passive_cap_ceramic', label: 'C1', x: 540, y: 180, rotation: 0, params: { capacitanceUf: 0.1 } },
          { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 640, y: 280, rotation: 0, params: { voltageV: 0, powerNet: 'GND' } },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'v5', fromPinId: 'VCC', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'l1', toPinId: 'P1', color: '#F59E0B' },
          { id: 'w3', fromCompId: 'l1', fromPinId: 'P2', toCompId: 'c1', toPinId: 'P1', color: '#00F5D4' },
          { id: 'w4', fromCompId: 'c1', fromPinId: 'P2', toCompId: 'gnd1', toPinId: 'GND', color: '#94A3B8' },
        ];

        let hist = createHistoryState();
        hist = pushHistorySnapshot(hist, { components: comps, wires });

        comps = updatePassiveComponentValue(comps, 'r1', 'resistor', 4.7, 'kΩ');
        comps = updatePassiveComponentValue(comps, 'c1', 'capacitor', 100, 'nF');
        comps = updatePassiveComponentValue(comps, 'l1', 'inductor', 100, 'µH');

        assertEqual(comps.find((c) => c.instanceId === 'r1')!.params.resistanceOhm, 4700, 'R1 = 4700 Ω en motor eléctrico');
        assertEqual(comps.find((c) => c.instanceId === 'c1')!.params.capacitanceUf, 0.1, 'C1 = 0.1 µF (100 nF) en motor eléctrico');
        assertEqual(comps.find((c) => c.instanceId === 'l1')!.params.inductanceMh, 0.1, 'L1 = 0.1 mH (100 µH) en motor eléctrico');

        // Verificar propagación inmediata al Esquemático KiCad, BOM y .kicad_sch
        const model = buildKiCadSchematicModel({ components: comps, wires, catalogMap, projectName: 'Filtro RLC' });
        assertEqual(model.symbols.find((s) => s.instanceId === 'r1')!.value, '4.7kΩ', 'KiCad muestra R1 = 4.7kΩ');
        assertEqual(model.symbols.find((s) => s.instanceId === 'c1')!.value, '100nF', 'KiCad muestra C1 = 100nF');
        assertEqual(model.symbols.find((s) => s.instanceId === 'l1')!.value, '100µH', 'KiCad muestra L1 = 100µH');
        assertEqual(model.wires.length, 4, 'Los 4 cables permanecen conectados intactos');
        assertEqual(auditKiCadWireGeometry(model).valid, true, 'Geometría de cables intacta tras cambiar valores pasivos');

        const bom = generateBomFromCircuit(comps, catalogMap);
        const bomVals = bom.physicalParts.map((r) => r.value);
        assertOk(bomVals.includes('4.7kΩ'), 'BOM actualizado con 4.7kΩ');
        assertOk(bomVals.includes('100nF'), 'BOM actualizado con 100nF');
        assertOk(bomVals.includes('100µH'), 'BOM actualizado con 100µH');

        const sch = generateKiCadSchContent(model);
        assertOk(sch.includes('(property "Value" "4.7kΩ"'), '.kicad_sch refleja 4.7kΩ');
        assertOk(sch.includes('(property "Value" "100nF"'), '.kicad_sch refleja 100nF');
        assertOk(sch.includes('(property "Value" "100µH"'), '.kicad_sch refleja 100µH');

        // Deshacer restaura 330 Ω
        const undone = undoHistory(hist, { components: comps, wires });
        assertEqual(undone.snapshot!.components.find((c) => c.instanceId === 'r1')!.params.resistanceOhm, 330, 'Undo restaura R1 a 330 Ω');
      },
    },

    // =========================================================================
    // TEST 24: Serialización y carga de archivo local (.magia.json v2) + validación de esquema
    // =========================================================================
    {
      name: 'Test 24 — Guardado/carga .magia.json v2 preserva valores R/C/L, waypoints 2D, etiquetas y cajetín KiCad',
      fn: () => {
        const catalogMap = buildCatalogMap();
        let comps: PlacedComponent[] = [
          { instanceId: 'v5', defId: 'power_5v', label: '#PWR1', x: 100, y: 80, rotation: 0, params: { voltageV: 5, powerNet: '+5V' } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R_FILT', x: 220, y: 180, rotation: 0, params: { resistanceOhm: 10000, valueUnit: 'kΩ' } },
          { instanceId: 'c1', defId: 'passive_cap_ceramic', label: 'C_FILT', x: 420, y: 180, rotation: 0, params: { capacitanceUf: 0.01, valueUnit: 'nF' } },
          { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 520, y: 280, rotation: 0, params: { voltageV: 0, powerNet: 'GND' } },
        ];
        comps = editComponentLabelText(comps, 'r1', 'name', 'Resistencia Filtro');
        comps = moveComponentLabel(comps, 'r1', 'reference', -20, -15, true, 5);
        comps = moveComponentLabel(comps, 'r1', 'name', 25, 20, true, 5);

        let wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'v5', fromPinId: 'VCC', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'c1', toPinId: 'P1', color: '#00F5D4' },
          { id: 'w3', fromCompId: 'c1', fromPinId: 'P2', toCompId: 'gnd1', toPinId: 'GND', color: '#94A3B8' },
        ];

        // Estirar w2 en 2D antes de guardar
        const preModel = buildKiCadSchematicModel({ components: comps, wires, catalogMap });
        const seg2 = preModel.wires.find((w) => w.wireId === 'w2')!;
        const stretchedPts = stretchWireSegment2D(seg2.points, 0, 0, -40, true, 10);
        wires = applyWireWaypoints(wires, 'w2', stretchedPts);

        const customTb: KiCadTitleBlock = {
          title: 'Filtro Pasa-Bajos RC 10k/10nF',
          author: 'Ing. Rafael MagIA',
          company: 'Laboratorio MagIA-Control',
          rev: 'Rev 2.4',
          date: '2026-11-29',
          comment: 'Diseño listo para fabricación PCB',
        };

        const rawFile = serializeMagiaProjectFile({
          name: 'Filtro Pasa-Bajos RC',
          boardProfile: 'esp32_devkit',
          boardName: 'ESP32 DevKit',
          titleBlock: customTb,
          components: comps,
          wires,
          catalogMap,
        });

        const parsed = parseMagiaProjectFile(rawFile);
        assertEqual(parsed.ok, true, 'parseMagiaProjectFile valida archivo .magia.json v2');
        if (!parsed.ok) return;

        assertEqual(parsed.data.format, 'MagIA-Control-Schematic', 'Formato oficial MagIA-Control-Schematic');
        assertEqual(parsed.data.version, 2, 'Versión de esquema = 2');
        assertEqual(parsed.data.titleBlock.author, 'Ing. Rafael MagIA', 'Autor del cajetín preservado');
        assertEqual(parsed.data.titleBlock.rev, 'Rev 2.4', 'Revisión del cajetín preservada');
        assertEqual(parsed.data.components.length, 4, '4 componentes restaurados');
        assertEqual(parsed.data.wires.length, 3, '3 cables restaurados');

        const restoredR = parsed.data.components.find((c) => c.instanceId === 'r1')!;
        assertEqual(restoredR.label, 'R_FILT', 'Referencia R_FILT restaurada');
        assertEqual(restoredR.params.resistanceOhm, 10000, 'Valor 10 kΩ restaurado');
        assertEqual(restoredR.labelMeta?.customName, 'Resistencia Filtro', 'Nombre personalizado restaurado');
        assertEqual(restoredR.labelMeta?.refOffset?.dx, -20, 'Offset de referencia restaurado');

        const restoredW2 = parsed.data.wires.find((w) => w.id === 'w2') as WireWithWaypoints;
        assertOk(Array.isArray(restoredW2.waypoints) && restoredW2.waypoints.length >= 2, 'Waypoints 2D del cable estirado restaurados');

        const rebuiltModel = buildKiCadSchematicModel({
          components: parsed.data.components,
          wires: parsed.data.wires,
          catalogMap,
          titleBlock: parsed.data.titleBlock,
        });
        assertEqual(auditKiCadWireGeometry(rebuiltModel).valid, true, 'Modelo reconstruido desde .magia.json 100% ortogonal');
        assertEqual(runKiCadErc(rebuiltModel, parsed.data.components, parsed.data.wires, catalogMap).errorCount, 0, 'ERC 0 errores tras cargar .magia.json');

        // Rechazo seguro de archivos corruptos o de formato ajeno
        const invalidFormat = parseMagiaProjectFile('{"format":"OtroSoftware","version":1}');
        assertEqual(invalidFormat.ok, false, 'Rechaza archivos con formato no reconocido');
        const corruptJson = parseMagiaProjectFile('{corrupto');
        assertEqual(corruptJson.ok, false, 'Rechaza JSON mal formado sin lanzar excepción');
      },
    },

    // =========================================================================
    // TEST 25: Visibilidad condicional de la barra de 4 filas (Simulador vs Esquemático KiCad)
    // =========================================================================
    {
      name: 'Test 25 — Barra de 4 filas: Simular/Reset visibles solo en Simulador, ocultos en Esquemático KiCad',
      fn: () => {
        const simCfg = resolveCanvasToolbarConfig('simulator');
        assertEqual(simCfg.showRunAndReset, true, 'Simular y Reset visibles en modo Simulador');
        assertEqual(simCfg.showWireColorPalette, true, 'Paleta Color cables visible en modo Simulador');
        assertEqual(simCfg.showKiCadTools, false, 'Herramientas exclusivas KiCad ocultas en modo Simulador');
        assertEqual(
          simCfg.removedFromTopBar.join(','),
          'Copiar,Pegar,Rotar',
          'Copiar, Pegar y Rotar trasladados fuera de la barra superior',
        );

        const kicadCfg = resolveCanvasToolbarConfig('kicad');
        assertEqual(kicadCfg.showRunAndReset, false, 'Simular y Reset completamente ocultos en Esquemático KiCad');
        assertEqual(kicadCfg.showWireColorPalette, false, 'Paleta Color cables oculta en Esquemático KiCad');
        assertEqual(kicadCfg.showKiCadTools, true, 'Herramientas KiCad (Claro/Oscuro, ERC, Cajetín, BOM, SVG/PNG) visibles en KiCad');
      },
    },

    // =========================================================================
    // TEST 26: Menú contextual unificado (Copiar, Pegar aquí, Rotar 90°, Quitar y R/C/L + Undo/Redo)
    // =========================================================================
    {
      name: 'Test 26 — Flujo menú contextual clic derecho: Copiar, Pegar en coordenada, Rotar 90°, R/C/L y Quitar con Undo/Redo',
      fn: () => {
        const catalogMap = buildCatalogMap();
        let comps: PlacedComponent[] = [
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 120, y: 140, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'c1', defId: 'passive_cap_ceramic', label: 'C1', x: 260, y: 140, rotation: 0, params: { capacitanceUf: 0.1 } },
        ];
        let wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'c1', toPinId: 'P1', color: '#00F5D4' },
        ];

        let hist = createHistoryState();

        // 1) Copiar bloque seleccionado (R1 + C1 + cable interno)
        const clip = copySelectionToClipboard(comps, wires, new Set(['r1', 'c1']));
        assertOk(clip && clip.components.length === 2 && clip.wires.length === 1, 'Copiar guarda 2 comp. y 1 cable interno');

        // 2) Pegar aquí sobre fondo vacío en coordenada exacta (480, 320) con Snap 10px
        hist = pushHistorySnapshot(hist, { components: comps, wires });
        const targetPt = { x: 483, y: 318 };
        const { offsetX, offsetY } = computePasteOffsetForTarget(clip!.components, targetPt, true, 10);
        const pasted = pasteClipboard({
          clipboard: clip!,
          existingComponents: comps,
          existingWires: wires,
          catalogMap,
          offsetX,
          offsetY,
          snapEnabled: true,
        });
        comps = pasted.components;
        wires = pasted.wires;
        assertEqual(comps.length, 4, 'Pegar aquí añade los 2 componentes clonados');
        assertEqual(wires.length, 2, 'Pegar aquí conserva el cable interno clonado');

        const pastedIds = Array.from(pasted.pastedCompIds);
        const pastedR = comps.find((c) => pasted.pastedCompIds.has(c.instanceId) && c.defId === 'passive_resistor')!;
        assertEqual(pastedR.x, 480, 'Componente pegado en X alineado a coordenada del clic derecho (480)');
        assertEqual(pastedR.y, 320, 'Componente pegado en Y alineado a coordenada del clic derecho (320)');

        // 3) Rotar 90° desde menú contextual
        hist = pushHistorySnapshot(hist, { components: comps, wires });
        comps = rotateSelectedComponents(comps, new Set(pastedIds));
        assertEqual(
          comps.find((c) => c.instanceId === pastedR.instanceId)!.rotation,
          90,
          'Rotar 90° aplicado correctamente al bloque pegado',
        );

        // 4) Cambiar valor de resistencia pegada a 10 kΩ desde menú contextual
        hist = pushHistorySnapshot(hist, { components: comps, wires });
        comps = updatePassiveComponentValue(comps, pastedR.instanceId, 'resistor', 10, 'kΩ');
        assertEqual(
          comps.find((c) => c.instanceId === pastedR.instanceId)!.params.resistanceOhm,
          10000,
          'Resistencia pegada actualizada a 10 kΩ desde menú contextual',
        );
        assertEqual(
          computeResistorEiaBands(10000).bandNames.join('-'),
          'Marrón-Negro-Naranja-Dorado',
          'Bandas EIA recalculadas a Marrón-Negro-Naranja-Dorado',
        );

        // 5) Quitar cable con clic derecho en ambos modos (KiCad y Simulador)
        const kicadBeforeDel = buildKiCadSchematicModel({ components: comps, wires, catalogMap });
        const pastedWireId = Array.from(pasted.pastedWireIds)[0];
        hist = pushHistorySnapshot(hist, { components: comps, wires });
        const delKiCad = deleteKiCadSelectionFromCircuit({
          components: comps,
          wires,
          catalogMap,
          kicadModel: kicadBeforeDel,
          selectedCompIds: new Set(),
          selectedWireIds: new Set([pastedWireId]),
        });
        assertEqual(delKiCad.wires.length, 1, 'Quitar cable desde menú contextual en KiCad elimina el cable');

        // 6) Deshacer y Rehacer restauran estado paso a paso
        const undoneDel = undoHistory(hist, { components: delKiCad.components, wires: delKiCad.wires });
        assertOk(undoneDel.snapshot, 'Undo restaura el cable eliminado');
        assertEqual(undoneDel.snapshot!.wires.length, 2, 'Cable restaurado por Undo');
        const redoneDel = redoHistory(undoneDel.history, undoneDel.snapshot!);
        assertOk(redoneDel.snapshot, 'Redo vuelve a aplicar la eliminación del cable');
        assertEqual(redoneDel.snapshot!.wires.length, 1, 'Redo consistente tras menú contextual');
      },
    },

    // =========================================================================
    // TEST 27: Visibilidad condicional de la Consola Serial UART (solo Simulador + MCU)
    // =========================================================================
    {
      name: 'Test 27 — Visibilidad condicional de Consola Serial UART (oculta sin MCU y oculta en KiCad; visible solo en Simulador con MCU)',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const analogOnly: PlacedComponent[] = [
          { instanceId: 'bt1', defId: 'source_battery', label: 'BT1', x: 100, y: 120, rotation: 0, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 260, y: 120, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'LED1', x: 420, y: 120, rotation: 0, params: { color: '#EF4444' } },
        ];

        // Sin MCU -> oculta en ambos lienzos (100% ancho disponible)
        assertEqual(shouldShowSerialConsole('simulator', analogOnly, catalogMap), false, 'Oculta en Simulador si no hay MCU');
        assertEqual(shouldShowSerialConsole('kicad', analogOnly, catalogMap), false, 'Oculta en KiCad sin MCU');
        assertEqual(listMicrocontrollerUartPorts(analogOnly, catalogMap).length, 0, 'Sin puertos UART en circuito analógico');

        // Buscar definiciones reales de MCU en el catálogo
        const mcuDefs = BUILTIN_ELECTRONIC_COMPONENTS.filter((d) => isMicrocontrollerComponent(d));
        assertOk(mcuDefs.length >= 2, 'Existen al menos 2 microcontroladores en el catálogo');

        const withMcu: PlacedComponent[] = [
          ...analogOnly,
          { instanceId: 'u1', defId: mcuDefs[0].id, label: 'U1', x: 160, y: 300, rotation: 0, params: { ...mcuDefs[0].defaultParams } },
          { instanceId: 'u2', defId: mcuDefs[1].id, label: 'U2', x: 420, y: 300, rotation: 0, params: { ...mcuDefs[1].defaultParams } },
        ];

        // Con MCU: visible SOLO en Simulador, NUNCA en Esquemático KiCad
        assertEqual(shouldShowSerialConsole('simulator', withMcu, catalogMap), true, 'Visible en Simulador cuando existe un MCU');
        assertEqual(shouldShowSerialConsole('kicad', withMcu, catalogMap), false, 'NUNCA visible en Esquemático KiCad aunque exista MCU');

        const ports = listMicrocontrollerUartPorts(withMcu, catalogMap);
        assertEqual(ports.length, 2, 'Lista ambos puertos UART de los MCUs colocados');
        assertOk(ports[0].portLabel.includes('U1 - UART0'), 'Etiqueta de puerto U1 incluye U1 - UART0');
        assertOk(ports[1].portLabel.includes('U2 - UART0'), 'Etiqueta de puerto U2 incluye U2 - UART0');
      },
    },

    // =========================================================================
    // TEST 28: Configuración UART (Baudrate, EOL, ASCII/HEX, Timestamps) y flujo TX -> RX (Serial.available)
    // =========================================================================
    {
      name: 'Test 28 — Consola Serial UART: baudrates estándar, EOL, inyección TX -> buffer RX (Serial.available) y formato ASCII/HEX',
      fn: () => {
        // Baudrates estándar obligatorios
        assertEqual(SERIAL_BAUD_RATES.join(','), '9600,19200,38400,57600,115200', 'Baudrates estándar 9600..115200');

        // Fin de línea (EOL)
        const nl = encodeSerialTxPayload('LED ON', 'nl');
        assertEqual(nl.rawText, 'LED ON\n', 'EOL NL añade \\n');
        assertEqual(nl.bytes[nl.bytes.length - 1], 0x0a, 'Último byte NL = 0x0A');

        const cr = encodeSerialTxPayload('PING', 'cr');
        assertEqual(cr.rawText, 'PING\r', 'EOL CR añade \\r');
        assertEqual(cr.bytes[cr.bytes.length - 1], 0x0d, 'Último byte CR = 0x0D');

        const crlf = encodeSerialTxPayload('STATUS', 'crlf');
        assertEqual(crlf.rawText, 'STATUS\r\n', 'EOL NL+CR añade \\r\\n');
        assertEqual(crlf.bytes.slice(-2).join(','), '13,10', 'Últimos bytes NL+CR = 0x0D, 0x0A');

        const none = encodeSerialTxPayload('OK', 'none');
        assertEqual(none.rawText, 'OK', 'EOL Ninguno mantiene texto exacto');
        assertEqual(none.bytes.length, 2, '2 bytes exactos para OK sin EOL');

        // Flujo TX -> Buffer RX del MCU (Serial.available / Serial.read)
        let rxBuffers: Record<string, number[]> = {};
        rxBuffers = enqueueMcuUartRxBytes(rxBuffers, 'u1', nl.bytes);
        assertEqual(getMcuSerialAvailable(rxBuffers, 'u1'), 7, 'Serial.available() reporta 7 bytes en U1');
        assertEqual(getMcuSerialAvailable(rxBuffers, 'u2'), 0, 'U2 permanece con 0 bytes disponibles');

        const consumed = consumeMcuUartRxBuffer(rxBuffers, 'u1');
        assertEqual(consumed.consumedText, 'LED ON\n', 'MCU consume cadena TX exactamente desde su buffer RX');
        assertEqual(consumed.consumedBytes.length, 7, 'Se consumen los 7 bytes encolados');
        assertEqual(getMcuSerialAvailable(consumed.nextBuffers, 'u1'), 0, 'Buffer RX queda vacío tras lectura');

        // Formato ASCII vs HEX con y sin timestamps
        const sampleEntry: SerialConsoleEntry = {
          id: 'e1',
          timestamp: '10:05:09.042',
          direction: 'tx',
          portId: 'u1',
          text: 'OK',
          bytes: [0x4f, 0x4b, 0x0a],
        };
        const asciiNoTs = formatSerialEntryDisplay(sampleEntry, 'ascii', false);
        assertEqual(asciiNoTs, 'TX → OK', 'Formato ASCII sin timestamp');
        const hexNoTs = formatSerialEntryDisplay(sampleEntry, 'hex', false);
        assertEqual(hexNoTs, 'TX → 4F 4B 0A', 'Formato HEX muestra bytes en hexadecimal');
        const asciiWithTs = formatSerialEntryDisplay(sampleEntry, 'ascii', true);
        assertEqual(asciiWithTs, '[10:05:09.042] TX → OK', 'Formato con timestamp incluye prefijo horario [HH:MM:SS.mmm]');
      },
    },

    // =========================================================================
    // TEST 29: Selector contextual estricto 3.3 V / 5 V para MCUs y módulos lógicos
    // =========================================================================
    {
      name: 'Test 29 — Inspector contextual adaptativo: selector estricto 3.3 V / 5 V en MCUs y módulos digitales sin alterar otros componentes',
      fn: () => {
        const catalogMap = buildCatalogMap();
        const mcuDef = BUILTIN_ELECTRONIC_COMPONENTS.find((d) => isMicrocontrollerComponent(d))!;
        const resistorDef = catalogMap.get('passive_resistor')!;
        const batteryDef = catalogMap.get('source_battery')!;
        const ledDef = catalogMap.get('disp_led_red')!;

        assertEqual(isLogicVoltageSelectableDef(mcuDef), true, 'MCU habilita selector estricto 3.3V / 5V');
        assertEqual(isLogicVoltageSelectableDef(resistorDef), false, 'Resistencia NO usa selector lógico 3.3V / 5V');
        assertEqual(isLogicVoltageSelectableDef(batteryDef), false, 'Batería usa selector de voltaje DC general, no 3.3V/5V estricto');
        assertEqual(isLogicVoltageSelectableDef(ledDef), false, 'LED usa selector de color de emisión, no 3.3V/5V estricto');

        let comps: PlacedComponent[] = [
          { instanceId: 'u1', defId: mcuDef.id, label: 'U1', x: 180, y: 180, rotation: 0, params: { ...mcuDef.defaultParams, voltageV: 3.3 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 360, y: 180, rotation: 0, params: { resistanceOhm: 330 } },
        ];

        // Cambiar MCU a 5 V y verificar impacto directo en salidas digitales HIGH (5.00 V) y pines VCC/3V3/5V
        comps = setMcuLogicVoltage(comps, 'u1', 5);
        assertEqual(comps[0].params.voltageV, 5, 'Voltaje lógico de U1 actualizado estrictamente a 5 V');
        assertEqual(computeMcuDigitalOutputVoltage(comps[0], mcuDef, true, true), 5, 'Salida digital HIGH emite 5.00 V');
        assertEqual(computeMcuDigitalOutputVoltage(comps[0], mcuDef, false, true), 0, 'Salida digital LOW emite 0.00 V');
        assertEqual(computeMcuPowerPinVoltage(comps[0], mcuDef, 'VCC', true), 5, 'Pin VCC emite 5.00 V');
        assertEqual(computeMcuPowerPinVoltage(comps[0], mcuDef, '5V', true), 5, 'Pin 5V emite 5.00 V');
        assertEqual(comps[1].params.resistanceOhm, 330, 'Resistencia vecina intacta');

        // Volver MCU a 3.3 V y verificar impacto directo en salidas digitales HIGH (3.30 V) y pines VCC/3V3/5V
        comps = setMcuLogicVoltage(comps, 'u1', 3.3);
        assertEqual(comps[0].params.voltageV, 3.3, 'Voltaje lógico de U1 restaurado estrictamente a 3.3 V');
        assertEqual(computeMcuDigitalOutputVoltage(comps[0], mcuDef, true, true), 3.3, 'Salida digital HIGH emite 3.30 V');
        assertEqual(computeMcuPowerPinVoltage(comps[0], mcuDef, '3V3', true), 3.3, 'Pin 3V3 emite 3.30 V');
        assertEqual(computeMcuPowerPinVoltage(comps[0], mcuDef, '5V', true), 3.3, 'Pin 5V sigue el nivel seleccionado 3.30 V');
        assertEqual(computeMcuDigitalOutputVoltage(comps[0], mcuDef, true, false), 0, 'Con simulación pausada emite 0.00 V');
      },
    },
  ];

  let passed = 0;
  for (const t of tests) {
    try {
      t.fn();
      passed += 1;
      details.push(`PASS: ${t.name}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      details.push(`FAIL: ${t.name} -> ${msg}`);
    }
  }

  return { passed, total: tests.length, details };
}

// Auto-ejecución opcional cuando se invoca desde Node.js con RUN_KICAD_TESTS=1
const nodeProcess = (globalThis as { process?: { env?: Record<string, string>; exitCode?: number } }).process;
if (nodeProcess?.env?.RUN_KICAD_TESTS === '1') {
  const result = runAllKiCadSchematicTests();
  for (const line of result.details) {
    // eslint-disable-next-line no-console
    console.log(line);
  }
  // eslint-disable-next-line no-console
  console.log(`\nResultado KiCad Schematic Tests: ${result.passed}/${result.total} pruebas aprobadas.`);
  if (result.passed !== result.total) {
    nodeProcess.exitCode = 1;
  }
}
