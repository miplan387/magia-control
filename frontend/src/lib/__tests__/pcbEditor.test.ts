import { BUILTIN_ELECTRONIC_COMPONENTS } from '../electronicComponentsCatalog';
import type { CircuitWire, ElectronicComponentDef, PlacedComponent } from '../electronicComponentsCatalog';
import {
  buildCustomElectronicComponent,
  importExternalComponentLibrary,
  importMultipleExternalFiles,
  mergeImportedComponents,
} from '../customComponentLibrary';
import {
  computeOscilloscopeReadout,
  formatFrequencyMetric,
  formatVoltageMetric,
} from '../oscilloscopeMetrics';
import {
  MAGIA_PROVIDERS,
  buildMagiaSystemPrompt,
  clearMagiaCredentialsAndHistory,
  createDefaultMagiaConfig,
  loadMagiaConfig,
  loadMagiaHistory,
  resolveEffectiveModel,
  saveMagiaConfig,
  saveMagiaHistory,
} from '../ai/magiaClient';
import {
  SEVEN_ACADEMY_LEVELS,
  resolveSevenLevelStatus,
} from '../academyLevels';
import {
  createDefaultTitleBlock,
  parseMagiaProjectFile,
  serializeMagiaProjectFile,
  shouldShowSerialConsole,
  validateSExpressionBalance,
} from '../kicadExporter';
import {
  buildPcb3DSceneDescriptor,
  compute3DCameraPose,
} from '../pcb/pcb3DGeometry';
import {
  addCornerMountingHolesM3,
  addSilkscreenText,
  addTrackSegmentsToPcb,
  autoRoutePcb,
  build45OrOrthoTracePoints,
  computePcbRatsnest,
  createPcbHistoryState,
  extractPcbNetsFromSchematic,
  getNetClassTrackWidthMm,
  insertViaAndToggleLayer,
  pushPcbHistorySnapshot,
  redoPcbHistory,
  runPcbDrc,
  syncSchematicToPcbState,
  undoPcbHistory,
} from '../pcb/pcbEngine';
import {
  getPcbPadWorldPositionMm,
  isPhysicalPcbComponent,
  resolveFootprintForDef,
} from '../pcb/pcbFootprints';
import {
  buildGerberZipBytes,
  generateExcellonDrillFile,
  generateGerberLayer,
  generateKiCadPcbContent,
  generatePickAndPlaceCsv,
} from '../pcb/pcbGerberExporter';
import {
  createDefaultPcbDocumentState,
  parseStandalonePcbFile,
  serializeStandalonePcbFile,
} from '../pcb/pcbTypes';

function assertEqual<T>(actual: T, expected: T, msg?: string): void {
  if (actual !== expected) {
    throw new Error(
      `${msg ? `${msg}: ` : ''}esperado ${JSON.stringify(expected)}, recibido ${JSON.stringify(actual)}`,
    );
  }
}

function assertOk(cond: unknown, msg: string): void {
  if (!cond) {
    throw new Error(`Fallo de aserción: ${msg}`);
  }
}

function buildCatalogMap(): Map<string, ElectronicComponentDef> {
  const m = new Map<string, ElectronicComponentDef>();
  for (const def of BUILTIN_ELECTRONIC_COMPONENTS) m.set(def.id, def);
  return m;
}

export function runAllPcbEditorTests(): { passed: number; total: number; details: string[] } {
  const details: string[] = [];

  const tests: Array<{ name: string; fn: () => void }> = [
    // =========================================================================
    // TEST 1: Catálogo de Footprints físicos en mm y exclusión de virtuales/Power
    // =========================================================================
    {
      name: 'Test 1 — Footprints físicos en mm (R, C, LED con Cátodo cuadrado, Borneras, ESP32/Arduino/STM32/DIP) y exclusión de virtuales',
      fn: () => {
        const catalog = buildCatalogMap();

        // Resistencia axial paso 10.16 mm
        const fpR = resolveFootprintForDef(catalog.get('passive_resistor')!);
        assertOk(fpR.footprintId.includes('R_Axial'), 'Resistencia usa footprint axial');
        assertEqual(fpR.pads.length, 2, 'Resistencia tiene 2 pads');
        const rPitch = Math.abs(fpR.pads[1].relXMm - fpR.pads[0].relXMm);
        assertEqual(Number(rPitch.toFixed(2)), 10.16, 'Paso de resistencia axial = 10.16 mm');

        // LED 5mm con Cátodo en pad cuadrado
        const fpLed = resolveFootprintForDef(catalog.get('disp_led_red')!);
        assertEqual(fpLed.packageName, 'LED_D5.0mm', 'LED usa huella LED_D5.0mm');
        const kPad = fpLed.pads.find((p) => p.pinId === 'K')!;
        assertEqual(kPad.shape, 'rect', 'Cátodo de LED tiene pad cuadrado (rect)');

        // Capacitores cerámico y electrolítico
        const fpCer = resolveFootprintForDef(catalog.get('passive_cap_ceramic')!);
        const fpElec = resolveFootprintForDef(catalog.get('passive_cap_electrolytic')!);
        assertOk(fpCer.packageName.includes('C_Disc'), 'Capacitor cerámico usa C_Disc');
        assertOk(fpElec.packageName.includes('CP_Radial'), 'Capacitor electrolítico usa CP_Radial');

        // Microcontroladores y DIP
        assertEqual(resolveFootprintForDef(catalog.get('mcu_esp32_devkit')!).packageName, 'ESP32_DevKit_V1', 'ESP32 DevKit');
        assertEqual(resolveFootprintForDef(catalog.get('mcu_arduino_uno')!).packageName, 'Arduino_UNO_Shield', 'Arduino UNO');
        assertEqual(resolveFootprintForDef(catalog.get('mcu_stm32_bluepill')!).packageName, 'STM32_BluePill', 'STM32 BluePill');
        assertOk(resolveFootprintForDef(catalog.get('mcu_avr_atmega328p')!).packageName.includes('DIP-28'), 'ATmega328P DIP-28');
        assertOk(resolveFootprintForDef(catalog.get('ic_ne555')!).packageName.includes('DIP-8'), 'NE555 DIP-8');

        // Instrumentos virtuales y símbolos Power/GND excluidos como huellas físicas
        assertEqual(isPhysicalPcbComponent(catalog.get('inst_multimeter_digital')), false, 'Tester excluido de PCB');
        assertEqual(isPhysicalPcbComponent(catalog.get('source_gnd')), false, 'Símbolo GND excluido como pieza física');
        assertEqual(isPhysicalPcbComponent(catalog.get('power_vcc')), false, 'Símbolo VCC excluido como pieza física');
        assertEqual(isPhysicalPcbComponent(catalog.get('conn_junction_node')), false, 'Nodo de unión excluido como pieza física');
        assertEqual(isPhysicalPcbComponent(catalog.get('passive_resistor')), true, 'Resistencia sí es pieza física PCB');
      },
    },

    // =========================================================================
    // TEST 2: Sincronización Netlist -> Ratsnest (incluyendo redes globales GND/VCC)
    // =========================================================================
    {
      name: 'Test 2 — Sincronización Netlist -> Ratsnest desde circuito maestro con redes globales GND/VCC y actualización al mover',
      fn: () => {
        const catalog = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'bt1', defId: 'source_battery', label: 'BT1', x: 80, y: 120, rotation: 0, params: { voltageV: 9 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 240, y: 120, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'LED1', x: 400, y: 120, rotation: 0, params: { color: '#EF4444' } },
          { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 80, y: 240, rotation: 0, params: {} },
          { instanceId: 'gnd2', defId: 'source_gnd', label: 'GND2', x: 400, y: 240, rotation: 0, params: {} },
          { instanceId: 'dmm1', defId: 'inst_multimeter_digital', label: 'TESTER', x: 300, y: 300, rotation: 0, params: {} },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'bt1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
          { id: 'w3', fromCompId: 'bt1', fromPinId: 'NEG', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
          { id: 'w4', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd2', toPinId: 'GND', color: '#1E293B' },
          { id: 'w5', fromCompId: 'dmm1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P2', color: '#EF4444' },
        ];

        const nets = extractPcbNetsFromSchematic(comps, wires, catalog);
        assertEqual(nets.length, 3, 'Se extraen 3 redes físicas: BT1+-R1, R1-LED1 y GND global');
        assertOk(nets.some((n) => n.netName === 'GND' && n.pads.length === 2), 'Red global GND une BT1:NEG y LED1:K');

        const pcb = syncSchematicToPcbState(createDefaultPcbDocumentState(), comps, wires, catalog);
        assertEqual(pcb.placements.length, 3, 'Solo se colocan 3 piezas físicas (BT1, R1, LED1), excluyendo Tester y GND');

        const rats = computePcbRatsnest(pcb, nets);
        assertEqual(rats.length, 3, 'Existen 3 guías Ratsnest pendientes antes de rutear');

        // Al activar GND Pour, la red GND queda conectada por el plano de masa
        const pcbWithPour = { ...pcb, gndPour: { ...pcb.gndPour, enabled: true, layer: 'B.Cu' as const } };
        const ratsAfterPour = computePcbRatsnest(pcbWithPour, nets);
        assertEqual(ratsAfterPour.length, 2, 'Plano de Masa GND conecta automáticamente los pads GND');

        // Consola Serial permanece oculta en modo PCB incluso si hubiera MCU
        assertEqual(shouldShowSerialConsole('pcb', comps, catalog), false, 'Consola Serial oculta en vista Diseño PCB');
      },
    },

    // =========================================================================
    // TEST 3: Ruteo en 1 Cara (bloquea Top F.Cu y Vías) y 2 Caras con Vías
    // =========================================================================
    {
      name: 'Test 3 — Modo 1 Cara (bloquea Top F.Cu y Vías) y Modo 2 Caras (Top F.Cu + Vía + Bottom B.Cu cierra Ratsnest)',
      fn: () => {
        const catalog = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 100, y: 100, rotation: 0, params: { resistanceOhm: 1000 } },
          { instanceId: 'led1', defId: 'disp_led_green', label: 'LED1', x: 240, y: 100, rotation: 0, params: { color: '#22C55E' } },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#22C55E' },
        ];
        const nets = extractPcbNetsFromSchematic(comps, wires, catalog);
        let pcb = syncSchematicToPcbState(createDefaultPcbDocumentState(), comps, wires, catalog);
        const r1 = pcb.placements.find((p) => p.instanceId === 'r1')!;
        const led1 = pcb.placements.find((p) => p.instanceId === 'led1')!;
        const pStart = getPcbPadWorldPositionMm(r1, r1.footprint.pads.find((p) => p.pinId === 'P2')!);
        const pEnd = getPcbPadWorldPositionMm(led1, led1.footprint.pads.find((p) => p.pinId === 'A')!);
        const netName = nets[0].netName;

        // A) Modo 1 Cara: debe rechazar Top F.Cu y Vías
        pcb = { ...pcb, board: { ...pcb.board, layerCount: 1 } };
        const blockedTop = addTrackSegmentsToPcb(pcb, {
          netName,
          layer: 'F.Cu',
          points: [pStart, pEnd],
          widthMm: 0.5,
        });
        assertEqual(blockedTop.ok, false, 'En 1 Cara se bloquea el trazado en Top (F.Cu)');
        const blockedVia = insertViaAndToggleLayer(pcb, 'B.Cu', 30, 30, netName);
        assertEqual(blockedVia.ok, false, 'En 1 Cara se bloquea la inserción de Vías');

        // B) Modo 2 Caras: F.Cu -> Vía en punto medio -> B.Cu conecta eléctricamente ambos pads
        pcb = { ...pcb, board: { ...pcb.board, layerCount: 2 } };
        const midX = (pStart.xMm + pEnd.xMm) / 2;
        const midY = (pStart.yMm + pEnd.yMm) / 2;

        const seg1 = addTrackSegmentsToPcb(pcb, {
          netName,
          layer: 'F.Cu',
          points: build45OrOrthoTracePoints(pStart.xMm, pStart.yMm, midX, midY, '45deg'),
          widthMm: 0.5,
        });
        assertOk(seg1.ok, 'Tramo 1 en Top F.Cu permitido en modo 2 Caras');
        if (!seg1.ok) throw new Error('reason' in seg1 ? seg1.reason : 'Error seg1');

        const viaRes = insertViaAndToggleLayer(seg1.state, 'F.Cu', midX, midY, netName);
        assertOk(viaRes.ok, 'Vía insertada correctamente en modo 2 Caras');
        if (!viaRes.ok) throw new Error('reason' in viaRes ? viaRes.reason : 'Error via');
        assertEqual(viaRes.nextLayer, 'B.Cu', 'Insertar vía conmuta capa activa de F.Cu -> B.Cu');

        const seg2 = addTrackSegmentsToPcb(viaRes.state, {
          netName,
          layer: viaRes.nextLayer,
          points: build45OrOrthoTracePoints(midX, midY, pEnd.xMm, pEnd.yMm, '45deg'),
          widthMm: 0.5,
        });
        assertOk(seg2.ok, 'Tramo 2 en Bottom B.Cu permitido tras vía');
        if (!seg2.ok) throw new Error('reason' in seg2 ? seg2.reason : 'Error seg2');

        const ratsAfter = computePcbRatsnest(seg2.state, nets);
        assertEqual(ratsAfter.length, 0, 'La pista Top + Vía + Bottom completa la red y vacía el Ratsnest');
      },
    },

    // =========================================================================
    // TEST 4: Auto-Router A* y Validación DRC (cortocircuito, capa inválida, fuera de borde, unrouted)
    // =========================================================================
    {
      name: 'Test 4 — Motor DRC detecta cortocircuitos en misma capa, permite cruce en 2 caras, detecta fuera de borde y Auto-Router resuelve redes',
      fn: () => {
        const catalog = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 80, y: 100, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'LED1', x: 240, y: 100, rotation: 0, params: { color: '#EF4444' } },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#EF4444' },
        ];
        const nets = extractPcbNetsFromSchematic(comps, wires, catalog);
        let pcb = syncSchematicToPcbState(createDefaultPcbDocumentState(), comps, wires, catalog);

        // 1) Sin pistas -> DRC detecta UNROUTED_NET
        const drcUnrouted = runPcbDrc(pcb, nets);
        assertEqual(drcUnrouted.passed, false, 'DRC falla cuando hay redes sin rutear');
        assertOk(drcUnrouted.violations.some((v) => v.code === 'UNROUTED_NET'), 'Reporta UNROUTED_NET');

        // 2) Auto-rutear la placa -> resuelve Ratsnest y DRC pasa con 0 errores
        const autoRes = autoRoutePcb(pcb, nets, 0.4);
        assertEqual(autoRes.routedCount, 1, 'Auto-Router traza la conexión pendiente');
        assertEqual(computePcbRatsnest(autoRes.state, nets).length, 0, 'Ratsnest llega a 0 tras Auto-Router');

        // 3) Cortocircuito: 2 pistas de distinta red cruzándose en la misma capa B.Cu
        const shortDoc = {
          ...autoRes.state,
          tracks: [
            ...autoRes.state.tracks,
            { id: 't_a', netName: 'NET_A', layer: 'B.Cu' as const, x1Mm: 50, y1Mm: 50, x2Mm: 70, y2Mm: 50, widthMm: 0.5 },
            { id: 't_b', netName: 'NET_B', layer: 'B.Cu' as const, x1Mm: 60, y1Mm: 40, x2Mm: 60, y2Mm: 60, widthMm: 0.5 },
          ],
        };
        const drcShort = runPcbDrc(shortDoc, nets);
        assertOk(drcShort.violations.some((v) => v.code === 'SHORT_CIRCUIT'), 'DRC detecta SHORT_CIRCUIT en cruce sobre misma capa');

        // 4) El mismo cruce en capas distintas (F.Cu vs B.Cu en modo 2 Caras) NO es cortocircuito
        const crossOkDoc = {
          ...autoRes.state,
          tracks: [
            ...autoRes.state.tracks,
            { id: 't_a', netName: 'NET_A', layer: 'F.Cu' as const, x1Mm: 50, y1Mm: 50, x2Mm: 70, y2Mm: 50, widthMm: 0.5 },
            { id: 't_b', netName: 'NET_B', layer: 'B.Cu' as const, x1Mm: 60, y1Mm: 40, x2Mm: 60, y2Mm: 60, widthMm: 0.5 },
          ],
        };
        const drcCrossOk = runPcbDrc(crossOkDoc, nets);
        assertEqual(
          drcCrossOk.violations.some((v) => v.code === 'SHORT_CIRCUIT'),
          false,
          'Cruce entre F.Cu y B.Cu en 2 caras NO genera cortocircuito',
        );

        // 5) Componente fuera de Edge.Cuts -> OUT_OF_BOARD
        const oobDoc = {
          ...autoRes.state,
          placements: autoRes.state.placements.map((p, idx) =>
            idx === 0 ? { ...p, xMm: autoRes.state.board.widthMm + 15 } : p,
          ),
        };
        const drcOob = runPcbDrc(oobDoc, nets);
        assertOk(drcOob.violations.some((v) => v.code === 'OUT_OF_BOARD'), 'DRC detecta OUT_OF_BOARD');
      },
    },

    // =========================================================================
    // TEST 5: Exportación Gerber RS-274X, Excellon (.drl), Pick & Place (.csv) y ZIP
    // =========================================================================
    {
      name: 'Test 5 — Generación válida Gerber RS-274X (%FSLAX/%ADD/D01-D03/M02*), Excellon (M48/T1C/M30), CPL CSV y ZIP PKZIP',
      fn: () => {
        const catalog = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 80, y: 100, rotation: 0, params: { resistanceOhm: 1000 } },
          { instanceId: 'led1', defId: 'disp_led_blue', label: 'LED1', x: 240, y: 100, rotation: 0, params: { color: '#3B82F6' } },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#3B82F6' },
        ];
        const nets = extractPcbNetsFromSchematic(comps, wires, catalog);
        const pcb = autoRoutePcb(
          syncSchematicToPcbState(createDefaultPcbDocumentState(), comps, wires, catalog),
          nets,
          0.5,
        ).state;

        const gbrBCu = generateGerberLayer(pcb, 'B.Cu', 'Proyecto_Test');
        assertOk(gbrBCu.includes('%FSLAX46Y46*%'), 'Gerber B.Cu incluye formato %FSLAX46Y46*%');
        assertOk(gbrBCu.includes('%MOMM*%'), 'Gerber B.Cu en milímetros %MOMM*%');
        assertOk(gbrBCu.includes('%ADD10'), 'Gerber B.Cu declara aperturas %ADD10...');
        assertOk(gbrBCu.includes('D03*'), 'Gerber B.Cu incluye flash de pads D03*');
        assertOk(gbrBCu.includes('D02*') && gbrBCu.includes('D01*'), 'Gerber B.Cu incluye trazos D02*/D01*');
        assertOk(gbrBCu.includes('M02*'), 'Gerber B.Cu cierra con M02*');

        const gbrEdge = generateGerberLayer(pcb, 'Edge.Cuts', 'Proyecto_Test');
        assertOk(gbrEdge.includes('D01*') && gbrEdge.includes('M02*'), 'Edge.Cuts contiene contorno cerrado');

        const drl = generateExcellonDrillFile(pcb, 'Proyecto_Test');
        assertOk(drl.includes('M48') && drl.includes('METRIC,TZ'), 'Excellon incluye cabecera M48 y METRIC,TZ');
        assertOk(/T1C\d+\.\d{3}/.test(drl), 'Excellon declara herramienta T1C...');
        assertOk(drl.includes('M30'), 'Excellon cierra con M30');

        const cpl = generatePickAndPlaceCsv(pcb);
        assertOk(cpl.startsWith('Designator,Val,Package,Mid X,Mid Y,Rotation,Layer'), 'CPL tiene cabecera estándar JLCPCB/KiCad');
        assertOk(cpl.includes('"R1"') && cpl.includes('"LED1"'), 'CPL incluye R1 y LED1');

        const { zipBytes, files, zipFilename } = buildGerberZipBytes(pcb, 'Proyecto Test');
        assertEqual(zipFilename, 'Proyecto_Test_Gerber.zip', 'Nombre de archivo ZIP sanitizado');
        assertOk(files.some((f) => f.filename.endsWith('-F_Cu.gbr')), 'Paquete 2 caras incluye F_Cu.gbr');
        assertOk(files.some((f) => f.filename.endsWith('-B_Cu.gbr')), 'Paquete incluye B_Cu.gbr');
        assertOk(files.some((f) => f.filename.endsWith('-F_Mask.gbr')), 'Paquete incluye F_Mask.gbr');
        assertOk(files.some((f) => f.filename.endsWith('-B_Mask.gbr')), 'Paquete incluye B_Mask.gbr');
        assertOk(files.some((f) => f.filename.endsWith('-F_SilkS.gbr')), 'Paquete incluye F_SilkS.gbr');
        assertOk(files.some((f) => f.filename.endsWith('-Edge_Cuts.gbr')), 'Paquete incluye Edge_Cuts.gbr');
        assertOk(files.some((f) => f.filename.endsWith('-PTH.drl')), 'Paquete incluye PTH.drl');
        assertOk(files.some((f) => f.filename.endsWith('-CPL.csv')), 'Paquete incluye CPL.csv');

        // Firma binaria PKZIP válida: Local File Header (0x50 0x4B 0x03 0x04) + EOCD (0x50 0x4B 0x05 0x06)
        assertEqual(zipBytes[0], 0x50, 'ZIP magic P');
        assertEqual(zipBytes[1], 0x4b, 'ZIP magic K');
        assertEqual(zipBytes[2], 0x03, 'ZIP magic 0x03');
        assertEqual(zipBytes[3], 0x04, 'ZIP magic 0x04');
        const eocdOff = zipBytes.length - 22;
        assertEqual(zipBytes[eocdOff], 0x50, 'ZIP EOCD P');
        assertEqual(zipBytes[eocdOff + 1], 0x4b, 'ZIP EOCD K');
        assertEqual(zipBytes[eocdOff + 2], 0x05, 'ZIP EOCD 0x05');
        assertEqual(zipBytes[eocdOff + 3], 0x06, 'ZIP EOCD 0x06');
      },
    },

    // =========================================================================
    // TEST 6: Geometría Vista 3D y Serialización/Deserialización en .magia.json
    // =========================================================================
    {
      name: 'Test 6 — Geometría 3D de pre-producción (FR-4 1.6mm, máscara, ENIG/HASL, bandas EIA) y persistencia en .magia.json',
      fn: () => {
        const catalog = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 80, y: 100, rotation: 0, params: { resistanceOhm: 10000 } },
          { instanceId: 'u1', defId: 'mcu_esp32_devkit', label: 'U1', x: 260, y: 100, rotation: 0, params: { voltageV: 3.3 } },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'u1', fromPinId: 'D2', toCompId: 'r1', toPinId: 'P1', color: '#00F5D4' },
        ];
        const nets = extractPcbNetsFromSchematic(comps, wires, catalog);
        let pcb = syncSchematicToPcbState(createDefaultPcbDocumentState(), comps, wires, catalog);
        pcb = {
          ...pcb,
          board: { ...pcb.board, solderMask: 'blue', finish: 'ENIG' },
          gndPour: { ...pcb.gndPour, enabled: true },
        };
        pcb = autoRoutePcb(pcb, nets, 0.5).state;

        const desc3D = buildPcb3DSceneDescriptor(pcb);
        assertEqual(desc3D.boardThicknessMm, 1.6, 'Grosor real FR-4 = 1.6 mm');
        assertEqual(desc3D.solderMask, 'blue', 'Máscara antisoldante azul aplicada');
        assertEqual(desc3D.finish, 'ENIG', 'Acabado ENIG dorado aplicado');
        assertEqual(desc3D.components.length, 2, '2 modelos 3D generados (R1 y U1)');
        const r3d = desc3D.components.find((c) => c.refDes === 'R1')!;
        assertEqual(r3d.resistorBands?.length, 4, 'Resistencia 3D incluye 4 bandas de color EIA reales');
        const esp3d = desc3D.components.find((c) => c.refDes === 'U1')!;
        assertEqual(esp3d.defId, 'mcu_esp32_devkit', 'Descriptor 3D preserva defId de ESP32 para textura HD');
        assertEqual(esp3d.packageName, 'ESP32_DevKit_V1', 'Descriptor 3D preserva packageName de ESP32');
        assertOk(esp3d.pinLabels.length >= 10, 'Descriptor 3D incluye etiquetas de pines para serigrafía HD de ESP32');

        const topPose = compute3DCameraPose('top', desc3D.boardWidthMm, desc3D.boardHeightMm);
        const botPose = compute3DCameraPose('bottom', desc3D.boardWidthMm, desc3D.boardHeightMm);
        assertOk(topPose.phiRad < 0.2 && botPose.phiRad > 2.9, 'Presets de cámara Top y Bottom (Soldaduras) son opuestos');

        // Round-trip completo dentro de .magia.json v2
        const rawJson = serializeMagiaProjectFile({
          name: 'Proyecto_PCB_Completo',
          boardProfile: 'esp32_devkit',
          titleBlock: createDefaultTitleBlock({ projectName: 'Proyecto_PCB_Completo' }),
          components: comps,
          wires,
          catalogMap: catalog,
          pcbLayout: pcb,
        });
        const parsed = parseMagiaProjectFile(rawJson);
        assertOk(parsed.ok, '.magia.json con pcbLayout parseado correctamente');
        if (!parsed.ok) throw new Error('error' in parsed ? parsed.error : 'Error parse');
        assertOk(parsed.data.pcbLayout, 'pcbLayout preservado tras deserialización');
        assertEqual(parsed.data.pcbLayout!.board.solderMask, 'blue', 'Color de máscara preservado en .magia.json');
        assertEqual(parsed.data.pcbLayout!.board.finish, 'ENIG', 'Acabado ENIG preservado en .magia.json');
        assertEqual(parsed.data.pcbLayout!.placements.length, 2, 'Huellas PCB preservadas en .magia.json');
        assertEqual(parsed.data.pcbLayout!.tracks.length, pcb.tracks.length, 'Pistas PCB preservadas en .magia.json');
      },
    },

    // =========================================================================
    // TEST 7: Historial Undo/Redo PCB y Guardado/Apertura .magia.pcb.json
    // =========================================================================
    {
      name: 'Test 7 — Historial Undo/Redo PCB y persistencia dedicada .magia.pcb.json (mountingHoles, silkscreen, tracks y vias)',
      fn: () => {
        const catalog = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 100, y: 100, rotation: 0, params: { resistanceOhm: 470 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'LED1', x: 260, y: 100, rotation: 0, params: { color: '#EF4444' } },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#EF4444' },
        ];
        const nets = extractPcbNetsFromSchematic(comps, wires, catalog);
        const doc0 = syncSchematicToPcbState(createDefaultPcbDocumentState(), comps, wires, catalog);

        let history = createPcbHistoryState();
        // Paso 1: agregar 4 taladros M3
        history = pushPcbHistorySnapshot(history, doc0);
        const doc1 = addCornerMountingHolesM3(doc0, 4.0);
        assertEqual(doc1.mountingHoles?.length ?? 0, 4, 'doc1 tiene 4 taladros M3');

        // Paso 2: agregar texto en serigrafía + auto-ruteo
        history = pushPcbHistorySnapshot(history, doc1);
        const doc2 = autoRoutePcb(addSilkscreenText(doc1, 20, 12, 'MAGIA REV 2.0'), nets, 0.35).state;
        assertEqual(doc2.silkscreen.length, 1, 'doc2 incluye 1 texto de serigrafía');
        assertOk(doc2.tracks.length > 0, 'doc2 incluye pistas auto-ruteadas');

        // Undo -> regresa a doc1 (sin serigrafía ni pistas, aún con 4 M3)
        const u1 = undoPcbHistory(history, doc2);
        assertOk(u1.state !== null, 'Primer Undo restaura estado anterior');
        assertEqual(u1.state!.silkscreen.length, 0, 'Primer Undo elimina texto de serigrafía');
        assertEqual(u1.state!.mountingHoles?.length ?? 0, 4, 'Primer Undo conserva los 4 taladros M3');

        // Undo 2 -> regresa a doc0 (0 M3)
        const u2 = undoPcbHistory(u1.history, u1.state!);
        assertOk(u2.state !== null, 'Segundo Undo restaura doc0');
        assertEqual(u2.state!.mountingHoles?.length ?? 0, 0, 'Segundo Undo vuelve a 0 taladros M3');

        // Redo -> vuelve a doc1 y luego doc2
        const r1 = redoPcbHistory(u2.history, u2.state!);
        assertEqual(r1.state!.mountingHoles?.length ?? 0, 4, 'Primer Redo restaura 4 taladros M3');
        const r2 = redoPcbHistory(r1.history, r1.state!);
        assertEqual(r2.state!.silkscreen.length, 1, 'Segundo Redo restaura texto de serigrafía');
        assertEqual(r2.state!.tracks.length, doc2.tracks.length, 'Segundo Redo restaura pistas');

        // Serialización y deserialización dedicada .magia.pcb.json
        const rawPcbFile = serializeStandalonePcbFile({
          name: 'Placa_Sensor_ESP32',
          rev: 'Rev 2.0',
          pcb: doc2,
        });
        const parsedPcb = parseStandalonePcbFile(rawPcbFile);
        assertOk(parsedPcb.ok, '.magia.pcb.json parseado correctamente');
        if (!parsedPcb.ok) throw new Error('error' in parsedPcb ? parsedPcb.error : 'Error parse PCB');
        assertEqual(parsedPcb.data.name, 'Placa_Sensor_ESP32', 'Nombre preservado en .magia.pcb.json');
        assertEqual(parsedPcb.data.rev, 'Rev 2.0', 'Revisión preservada en .magia.pcb.json');
        assertEqual(parsedPcb.data.pcb.mountingHoles?.length ?? 0, 4, '4 taladros M3 preservados en .magia.pcb.json');
        assertEqual(parsedPcb.data.pcb.silkscreen.length, 1, 'Serigrafía preservada en .magia.pcb.json');
        assertEqual(parsedPcb.data.pcb.tracks.length, doc2.tracks.length, 'Pistas preservadas en .magia.pcb.json');
      },
    },

    // =========================================================================
    // TEST 8: Taladros 4x M3 en Excellon, Net Classes automáticas y .kicad_pcb S-Expression
    // =========================================================================
    {
      name: 'Test 8 — 4× M3 en Excellon (3.200 mm), Net Classes automáticas (0.80 mm potencia vs 0.35 mm señal) y .kicad_pcb balanceado',
      fn: () => {
        const catalog = buildCatalogMap();
        const comps: PlacedComponent[] = [
          { instanceId: 'bt1', defId: 'source_battery', label: 'BT1', x: 80, y: 120, rotation: 0, params: { voltageV: 5 } },
          { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 240, y: 120, rotation: 0, params: { resistanceOhm: 330 } },
          { instanceId: 'led1', defId: 'disp_led_red', label: 'LED1', x: 400, y: 120, rotation: 0, params: { color: '#EF4444' } },
          { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 80, y: 240, rotation: 0, params: {} },
          { instanceId: 'gnd2', defId: 'source_gnd', label: 'GND2', x: 400, y: 240, rotation: 0, params: {} },
        ];
        const wires: CircuitWire[] = [
          { id: 'w1', fromCompId: 'bt1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
          { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
          { id: 'w3', fromCompId: 'bt1', fromPinId: 'NEG', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
          { id: 'w4', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd2', toPinId: 'GND', color: '#1E293B' },
        ];

        // 1) Validación unitaria de Net Classes
        assertEqual(getNetClassTrackWidthMm('GND', 0.35, 0.8), 0.8, 'Red GND usa ancho de potencia 0.80 mm');
        assertEqual(getNetClassTrackWidthMm('VCC', 0.35, 0.8), 0.8, 'Red VCC usa ancho de potencia 0.80 mm');
        assertEqual(getNetClassTrackWidthMm('Net-(R1-P2)', 0.35, 0.8), 0.35, 'Red de señal usa ancho 0.35 mm');

        // 2) Auto-Router con Net Classes + 4× M3 + serigrafía
        const nets = extractPcbNetsFromSchematic(comps, wires, catalog);
        let pcb = syncSchematicToPcbState(createDefaultPcbDocumentState(), comps, wires, catalog);
        pcb = addCornerMountingHolesM3(pcb, 4.0);
        pcb = addSilkscreenText(pcb, 30, 8, 'MAGIA PCB');
        pcb = autoRoutePcb(pcb, nets, 0.35, true).state;

        const gndTracks = pcb.tracks.filter((t) => t.netName === 'GND');
        const signalTracks = pcb.tracks.filter((t) => t.netName !== 'GND');
        assertOk(gndTracks.length > 0 && gndTracks.every((t) => t.widthMm === 0.8), 'Pistas GND auto-ruteadas con 0.80 mm');
        assertOk(signalTracks.length > 0 && signalTracks.every((t) => t.widthMm === 0.35), 'Pistas de señal auto-ruteadas con 0.35 mm');

        // 3) Excellon .drl debe incluir herramienta 3.200 mm para los 4 taladros M3
        const drl = generateExcellonDrillFile(pcb, 'Placa_M3');
        assertOk(drl.includes('C3.200'), 'Archivo Excellon declara broca de 3.200 mm para taladros M3');

        // 4) Exportación nativa .kicad_pcb con S-Expression balanceada
        const kicadPcb = generateKiCadPcbContent(pcb, 'Placa_M3');
        assertOk(kicadPcb.startsWith('(kicad_pcb'), 'Archivo .kicad_pcb inicia con (kicad_pcb ...)');
        assertOk(kicadPcb.includes('(footprint "MountingHole:MountingHole_3.2mm_M3_Pad"'), 'Incluye footprints MountingHole M3');
        assertOk(kicadPcb.includes('(gr_text "MAGIA PCB"'), 'Incluye texto de serigrafía F.SilkS');
        const balance = validateSExpressionBalance(kicadPcb);
        assertEqual(balance.balanced, true, `S-Expression .kicad_pcb debe estar balanceada (balance=${balance.depth})`);
      },
    },

    // =========================================================================
    // TEST 9: Auditoría de pinouts reales — ESP32 DOIT DevKit V1 (30 pines exactos)
    // =========================================================================
    {
      name: 'Test 9 — ESP32 DOIT DevKit V1 tiene exactamente 30 pines reales (15×2), huella PCB 30 pads y 0 pines duplicados en el catálogo',
      fn: () => {
        const catalog = buildCatalogMap();
        const esp32 = catalog.get('mcu_esp32_devkit')!;
        assertOk(Boolean(esp32), 'ESP32 DevKit V1 existe en el catálogo');
        assertEqual(esp32.pins.length, 30, 'ESP32 DevKit V1 tiene exactamente 30 pines');

        const leftIds = esp32.pins.filter((p) => p.side === 'left').map((p) => p.id);
        const rightIds = esp32.pins.filter((p) => p.side === 'right').map((p) => p.id);
        assertEqual(
          leftIds.join(','),
          'EN,VP,VN,D34,D35,D32,D33,D25,D26,D27,D14,D12,D13,GND,VIN',
          'Columna izquierda exacta de 15 pines del ESP32 DOIT DevKit V1',
        );
        assertEqual(
          rightIds.join(','),
          'D23,D22,TX0,RX0,D21,D19,D18,D5,TX2,RX2,D4,D2,D15,GND2,3V3',
          'Columna derecha exacta de 15 pines del ESP32 DOIT DevKit V1',
        );

        const fpEsp = resolveFootprintForDef(esp32);
        assertEqual(fpEsp.pads.length, 30, 'Huella PCB ESP32 DevKit V1 genera exactamente 30 pads');
        const leftPads = fpEsp.pads.filter((p) => p.relXMm < 0);
        const rightPads = fpEsp.pads.filter((p) => p.relXMm > 0);
        assertEqual(leftPads.length, 15, '15 pads físicos en fila izquierda');
        assertEqual(rightPads.length, 15, '15 pads físicos en fila derecha');
        assertEqual(
          Number((rightPads[0].relXMm - leftPads[0].relXMm).toFixed(2)),
          25.4,
          'Separación real entre filas = 25.4 mm',
        );

        // Auditoría de unicidad de IDs de pin en todo el catálogo integrado
        for (const def of BUILTIN_ELECTRONIC_COMPONENTS) {
          const unique = new Set(def.pins.map((p) => p.id));
          assertEqual(
            unique.size,
            def.pins.length,
            `El componente ${def.id} no debe tener IDs de pin duplicados`,
          );
        }
      },
    },

    // =========================================================================
    // TEST 10: Creador de Componentes Propios e Importador Externo (.json / .kicad_sym / .kicad_mod)
    // =========================================================================
    {
      name: 'Test 10 — Creador Visual de Componentes (DIL/Quad) e Importador Externo (.json, .kicad_sym, .kicad_mod) sin sobrescribir built-ins',
      fn: () => {
        // 1) Creador de componente propio con huella Quad 8 pines
        const customComp = buildCustomElectronicComponent({
          name: 'Sensor BME280 Custom',
          refPrefix: 'U',
          category: 'SENSORS',
          libraryName: 'Mis Sensores',
          description: 'Sensor I2C de presión y humedad',
          symbolType: 'ic_dip',
          accentColor: '#00F5D4',
          width: 150,
          height: 110,
          layout: 'quad',
          pins: [
            { id: 'VCC', label: 'VCC', electricalType: 'power_in' },
            { id: 'GND', label: 'GND', electricalType: 'power_in' },
            { id: 'SDA', label: 'SDA', electricalType: 'bidirectional' },
            { id: 'SCL', label: 'SCL', electricalType: 'input' },
            { id: 'CSB', label: 'CSB', electricalType: 'input' },
            { id: 'SDO', label: 'SDO', electricalType: 'output' },
            { id: 'INT1', label: 'INT1', electricalType: 'output' },
            { id: 'INT2', label: 'INT2', electricalType: 'output' },
          ],
          pitchMm: 1.27,
          rowSpacingMm: 7.62,
          bodyWidthMm: 10,
          bodyHeightMm: 10,
        });
        assertEqual(customComp.pins.length, 8, 'Componente personalizado creado con 8 pines');
        const customFp = resolveFootprintForDef(customComp);
        assertEqual(customFp.pads.length, 8, 'Huella PCB Quad personalizada genera 8 pads');

        // 2) Importador .kicad_sym
        const sampleSym = `(kicad_symbol_lib (version 20231120)
          (symbol "ADS1115"
            (property "Reference" "U")
            (property "Description" "ADC I2C 16-bit")
            (pin power_in line (at 0 0 0) (length 2.54) (name "VDD") (number "1"))
            (pin power_in line (at 0 -2.54 0) (length 2.54) (name "GND") (number "2"))
            (pin bidirectional line (at 0 -5.08 0) (length 2.54) (name "SDA") (number "3"))
            (pin input line (at 0 -7.62 0) (length 2.54) (name "SCL") (number "4"))
          )
        )`;
        const symRes = importExternalComponentLibrary(sampleSym, 'ads1115.kicad_sym');
        assertEqual(symRes.ok, true, 'Parser .kicad_sym válido');
        assertEqual(symRes.components.length, 1, 'Extrae 1 símbolo ADS1115');
        assertEqual(symRes.components[0].pins.length, 4, 'ADS1115 tiene 4 pines importados');

        // 3) Importador .kicad_mod
        const sampleMod = `(footprint "SOT-23-5_Test"
          (pad "1" smd rect (at -1.3 -0.95) (size 0.6 1.1) (layers "F.Cu"))
          (pad "2" smd rect (at -1.3 0.0) (size 0.6 1.1) (layers "F.Cu"))
          (pad "3" smd rect (at -1.3 0.95) (size 0.6 1.1) (layers "F.Cu"))
          (pad "4" smd rect (at 1.3 0.95) (size 0.6 1.1) (layers "F.Cu"))
          (pad "5" smd rect (at 1.3 -0.95) (size 0.6 1.1) (layers "F.Cu"))
        )`;
        const modRes = importExternalComponentLibrary(sampleMod, 'sot23.kicad_mod');
        assertEqual(modRes.ok, true, 'Parser .kicad_mod válido');
        assertEqual(modRes.components[0].pins.length, 5, 'Huella .kicad_mod extrae 5 pads');

        // 4) Detección explícita de formato legado KiCad 4/5 (.lib / .dcm / .mod)
        const legacyRes = importExternalComponentLibrary('EESchema-LIBRARY Version 2.4\n#End Library', 'old_parts.lib');
        assertEqual(legacyRes.ok, false, 'Formato legado KiCad 4/5 (.lib) rechazado con aviso claro');
        assertEqual(legacyRes.format, 'legacy_kicad', 'Formato detectado como legacy_kicad');
        assertOk(Boolean(legacyRes.error?.includes('KiCad 4/5')), 'Mensaje sugiere exportar a formato moderno');

        // 5) Importación múltiple / carpeta .pretty con mezcla de archivo válido + legado
        const batchRes = importMultipleExternalFiles([
          { name: 'sot23.kicad_mod', content: sampleMod },
          { name: 'old.mod', content: 'PCBNEW-LibModule-V1' },
        ]);
        assertEqual(batchRes.ok, true, 'Lote .pretty importa huellas válidas aunque haya archivos legados');
        assertEqual(batchRes.components.length, 1, 'Lote extrae 1 huella válida');
        assertOk(batchRes.warnings.length >= 1, 'Lote reporta advertencia por archivo legado .mod');

        // 6) Protección de built-ins al fusionar
        const merged = mergeImportedComponents([], [
          { ...customComp, id: 'mcu_esp32_devkit' },
        ]);
        assertOk(
          merged[0].id !== 'mcu_esp32_devkit',
          'mergeImportedComponents renombra IDs colisionados para no sobrescribir built-ins',
        );
      },
    },

    // =========================================================================
    // TEST 11: Indicadores numéricos del Osciloscopio Digital (Amplitud y Frecuencia)
    // =========================================================================
    {
      name: 'Test 11 — Osciloscopio Digital: cálculo y formato de Amplitud (mV/V) y Frecuencia (Hz/kHz/MHz), DC y sin señal',
      fn: () => {
        assertEqual(formatVoltageMetric(0.45), '450.0 mV', 'Voltajes < 1V se muestran en mV');
        assertEqual(formatVoltageMetric(3.3), '3.30 V', 'Voltajes >= 1V se muestran en V');
        assertEqual(formatFrequencyMetric(50), '50.00 Hz', 'Frecuencias bajas en Hz');
        assertEqual(formatFrequencyMetric(2500), '2.50 kHz', 'Frecuencias >= 1000 Hz en kHz');
        assertEqual(formatFrequencyMetric(1_200_000), '1.20 MHz', 'Frecuencias >= 1 MHz en MHz');

        // 1) Señal senoidal AC activa (5 Vpp -> 2.50 V pico, 1 kHz -> T = 1.00 ms)
        const acRead = computeOscilloscopeReadout(
          { waveform: 'sine', freqHz: 1000, vpp: 5, offsetV: 2.5 },
          2.5,
          true,
        );
        assertEqual(acRead.status, 'signal', 'Señal AC detectada como signal');
        assertEqual(acRead.amplitudeLabel, '2.50 V', 'Amplitud pico = 2.50 V');
        assertEqual(acRead.vppLabel, '5.00 V', 'Amplitud pico-pico = 5.00 V');
        assertEqual(acRead.frequencyLabel, '1.00 kHz', 'Frecuencia = 1.00 kHz');
        assertEqual(acRead.periodLabel, '1.00 ms', 'Período = 1.00 ms');

        // 2) Señal DC estática (3.3 V)
        const dcRead = computeOscilloscopeReadout(undefined, 3.3, true);
        assertEqual(dcRead.status, 'dc', 'Señal DC detectada limpiamente');
        assertEqual(dcRead.amplitudeLabel, '3.30 V', 'Amplitud DC = 3.30 V');
        assertEqual(dcRead.frequencyLabel, 'DC (0 Hz)', 'Frecuencia DC muestra DC (0 Hz)');

        // 3) Sin señal (0 V)
        const emptyRead = computeOscilloscopeReadout(undefined, 0, true);
        assertEqual(emptyRead.status, 'idle', '0 V sin onda -> estado idle');
        assertEqual(emptyRead.frequencyLabel, 'Sin señal', 'Sin señal muestra estado limpio');

        // 4) Simulación detenida
        const pausedRead = computeOscilloscopeReadout(
          { waveform: 'square', freqHz: 500, vpp: 3.3, offsetV: 1.65 },
          1.65,
          false,
        );
        assertEqual(pausedRead.status, 'idle', 'Simulación pausada -> estado idle');
        assertEqual(pausedRead.frequencyLabel, 'Detenido', 'Simulación pausada muestra Detenido');
      },
    },

    // =========================================================================
    // TEST 12: Academia Fase 1 — 7 Niveles ordenados y Cliente MagIA BYOK (localStorage)
    // =========================================================================
    {
      name: 'Test 12 — Vitrina de 7 niveles (1 Principiante -> 7 Experto) y cliente MagIA BYOK 100% localStorage',
      fn: () => {
        // 1) Verificar orden estricto de los 7 niveles
        assertEqual(SEVEN_ACADEMY_LEVELS.length, 7, 'Deben existir exactamente 7 niveles en la vitrina');
        assertEqual(SEVEN_ACADEMY_LEVELS[0].number, 1, 'Primer nivel es Nivel 1');
        assertEqual(SEVEN_ACADEMY_LEVELS[0].name, 'Principiante', 'Nivel 1 se llama Principiante');
        assertEqual(SEVEN_ACADEMY_LEVELS[6].number, 7, 'Último nivel es Nivel 7');
        assertEqual(SEVEN_ACADEMY_LEVELS[6].name, 'Experto', 'Nivel 7 se llama Experto');
        for (let i = 0; i < 7; i++) {
          assertEqual(SEVEN_ACADEMY_LEVELS[i].number, i + 1, `Nivel ${i + 1} en posición correcta`);
        }

        // Estado visual por progresión: Nivel 1 disponible/recomendado, Nivel 7 bloqueado sin progreso
        const st1 = resolveSevenLevelStatus(SEVEN_ACADEMY_LEVELS[0], null, {
          skillLevel: 'beginner',
        });
        assertEqual(st1, 'recommended', 'Nivel 1 marcado como recomendado para perfil beginner');
        const st7 = resolveSevenLevelStatus(SEVEN_ACADEMY_LEVELS[6], null, null);
        assertEqual(st7, 'locked', 'Nivel 7 bloqueado por defecto hasta desbloquear Avanzado');

        // 2) Cliente MagIA BYOK en almacenamiento local simulado
        const mem = new Map<string, string>();
        const mockStorage = {
          getItem: (k: string) => mem.get(k) ?? null,
          setItem: (k: string, v: string) => {
            mem.set(k, v);
          },
          removeItem: (k: string) => {
            mem.delete(k);
          },
        };

        assertOk('gemini' in MAGIA_PROVIDERS && 'groq' in MAGIA_PROVIDERS && 'openrouter' in MAGIA_PROVIDERS && 'ollama' in MAGIA_PROVIDERS, 'Los 4 proveedores gratuitos/BYOK están registrados');
        const cfg = { ...createDefaultMagiaConfig(), provider: 'groq' as const, model: 'llama-3.3-70b-versatile', apiKey: 'gsk_test_123', customModel: 'custom-llama' };
        saveMagiaConfig(cfg, mockStorage);
        const loaded = loadMagiaConfig(mockStorage);
        assertEqual(loaded.provider, 'groq', 'Proveedor guardado en localStorage');
        assertEqual(loaded.apiKey, 'gsk_test_123', 'API Key guardada solo en localStorage');
        assertEqual(resolveEffectiveModel(loaded), 'custom-llama', 'Modelo personalizado tiene prioridad');

        saveMagiaHistory('eb:eb-1', [{ id: 'm1', role: 'user', content: 'Hola MagIA', timestamp: '2026-12-01' }], mockStorage);
        assertEqual(loadMagiaHistory('eb:eb-1', mockStorage).length, 1, 'Historial guardado localmente');

        const prompt = buildMagiaSystemPrompt({
          courseTitle: 'Electrónica Básica',
          courseLevel: 'Principiante',
          lessonTitle: 'Ley de Ohm',
          lessonSummary: 'Relación entre voltaje, corriente y resistencia.',
        });
        assertOk(prompt.includes('Ley de Ohm') && prompt.includes('Simulador'), 'System prompt contextualizado con lección y simulador');

        clearMagiaCredentialsAndHistory('eb:eb-1', mockStorage);
        assertEqual(loadMagiaConfig(mockStorage).apiKey, '', 'Borrar clave limpia API Key');
        assertEqual(loadMagiaHistory('eb:eb-1', mockStorage).length, 0, 'Borrar historial limpia mensajes');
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

const nodeProcess = (globalThis as { process?: { env?: Record<string, string>; exitCode?: number } }).process;
if (nodeProcess?.env?.RUN_PCB_TESTS === '1') {
  const result = runAllPcbEditorTests();
  for (const line of result.details) {
    // eslint-disable-next-line no-console
    console.log(line);
  }
  // eslint-disable-next-line no-console
  console.log(`\nResultado PCB Editor Tests: ${result.passed}/${result.total} pruebas aprobadas.`);
  if (result.passed !== result.total) {
    nodeProcess.exitCode = 1;
  }
}
