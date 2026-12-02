import { BUILTIN_ELECTRONIC_COMPONENTS } from '../electronicComponentsCatalog';
import type { CircuitWire, ElectronicComponentDef, PlacedComponent } from '../electronicComponentsCatalog';
import {
  DEFAULT_PERFBOARD_ID,
  PERFBOARD_CATALOG,
  PERFBOARD_PITCH_MM,
  getColumnLabel,
  getPerfboardSpecById,
  getRowLabel,
  gridToMm,
  mmToGrid,
} from '../perfboard/perfboardCatalog';
import {
  computePerfboardRatsnest,
  createDefaultPerfboardState,
  detectPerfboardShorts,
  getPinCoordinates,
  importPerfboardFromSchematic,
  mirrorColForView,
  perfboardToPcb3DState,
} from '../perfboard/perfboardEngine';
import type {
  PerfboardComponent,
  PerfboardDocumentState,
  PerfboardWire,
} from '../perfboard/perfboardEngine';

interface NodeProcessLike {
  env?: Record<string, string | undefined>;
  exitCode?: number;
}

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    throw new Error(`Assertion failed: ${msg}`);
  }
}

function assertEqual<T>(actual: T, expected: T, msg: string): void {
  if (actual !== expected) {
    throw new Error(
      `Assertion failed: ${msg} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
}

function assertAlmostEqual(actual: number, expected: number, eps: number, msg: string): void {
  if (Math.abs(actual - expected) > eps) {
    throw new Error(
      `Assertion failed: ${msg} — expected ~${expected} (±${eps}), got ${actual}`,
    );
  }
}

function buildCatalogMap(): Map<string, ElectronicComponentDef> {
  const map = new Map<string, ElectronicComponentDef>();
  for (const def of BUILTIN_ELECTRONIC_COMPONENTS) {
    map.set(def.id, def);
  }
  return map;
}

export function runPerfboardEngineTests(): { passed: number; total: number } {
  let passed = 0;

  // ===========================================================================
  // TEST 1: Catálogo comercial 2.54 mm (4 FR-4 verde + 3 Baquelita) y gridToMm
  // ===========================================================================
  {
    assertEqual(PERFBOARD_PITCH_MM, 2.54, 'Paso estándar de perfboard es 2.54 mm');
    assertEqual(PERFBOARD_CATALOG.length, 7, 'Catálogo comercial contiene exactamente 7 placas');
    assertEqual(DEFAULT_PERFBOARD_ID, 'fr4-50x70', 'Placa por defecto es fr4-50x70');

    const expectedFr4: Array<{ id: string; widthMm: number; heightMm: number }> = [
      { id: 'fr4-20x80', widthMm: 20, heightMm: 80 },
      { id: 'fr4-30x70', widthMm: 30, heightMm: 70 },
      { id: 'fr4-40x60', widthMm: 40, heightMm: 60 },
      { id: 'fr4-50x70', widthMm: 50, heightMm: 70 },
    ];
    const expectedBakelite: Array<{ id: string; widthMm: number; heightMm: number }> = [
      { id: 'bak-50x70', widthMm: 50, heightMm: 70 },
      { id: 'bak-70x90', widthMm: 70, heightMm: 90 },
      { id: 'bak-90x150', widthMm: 90, heightMm: 150 },
    ];

    const fr4Boards = PERFBOARD_CATALOG.filter((b) => b.material === 'fr4_green');
    const bakBoards = PERFBOARD_CATALOG.filter((b) => b.material === 'bakelite_brown');
    assertEqual(fr4Boards.length, 4, 'Existen exactamente 4 placas FR-4 verde doble cara');
    assertEqual(bakBoards.length, 3, 'Existen exactamente 3 placas baquelita/fenólica una cara');

    for (const exp of expectedFr4) {
      const spec = getPerfboardSpecById(exp.id);
      assertEqual(spec.id, exp.id, `Placa FR-4 ${exp.id} encontrada`);
      assertEqual(spec.widthMm, exp.widthMm, `${exp.id} widthMm`);
      assertEqual(spec.heightMm, exp.heightMm, `${exp.id} heightMm`);
      assertEqual(spec.doubleSided, true, `${exp.id} es doble cara`);
      assertEqual(spec.platedHoles, true, `${exp.id} tiene agujeros metalizados`);
      assertEqual(spec.hasEdgeSilkscreen, true, `${exp.id} tiene serigrafía de bordes`);
    }

    for (const exp of expectedBakelite) {
      const spec = getPerfboardSpecById(exp.id);
      assertEqual(spec.id, exp.id, `Placa baquelita ${exp.id} encontrada`);
      assertEqual(spec.widthMm, exp.widthMm, `${exp.id} widthMm`);
      assertEqual(spec.heightMm, exp.heightMm, `${exp.id} heightMm`);
      assertEqual(spec.doubleSided, false, `${exp.id} es una cara`);
      assertEqual(spec.platedHoles, false, `${exp.id} no tiene agujeros metalizados`);
      assertEqual(spec.hasEdgeSilkscreen, false, `${exp.id} no tiene serigrafía de bordes`);
    }

    // Fallback a placa por defecto si el ID no existe
    assertEqual(
      getPerfboardSpecById('inexistente').id,
      DEFAULT_PERFBOARD_ID,
      'ID desconocido devuelve la placa por defecto',
    );

    // Conversión exacta gridToMm y roundtrip mmToGrid
    const spec50x70 = getPerfboardSpecById('fr4-50x70');
    const p00 = gridToMm(0, 0, spec50x70);
    const p10 = gridToMm(1, 0, spec50x70);
    const p01 = gridToMm(0, 1, spec50x70);
    const p57 = gridToMm(5, 7, spec50x70);

    assertAlmostEqual(p00.xMm, spec50x70.marginXMm, 1e-3, 'gridToMm(0,0).xMm == marginXMm');
    assertAlmostEqual(p00.yMm, spec50x70.marginYMm, 1e-3, 'gridToMm(0,0).yMm == marginYMm');
    assertAlmostEqual(p10.xMm - p00.xMm, 2.54, 1e-3, 'Incremento de 1 columna = 2.54 mm');
    assertAlmostEqual(p01.yMm - p00.yMm, 2.54, 1e-3, 'Incremento de 1 fila = 2.54 mm');
    assertAlmostEqual(p57.xMm, spec50x70.marginXMm + 5 * 2.54, 1e-3, 'gridToMm(5,7).xMm exacto');
    assertAlmostEqual(p57.yMm, spec50x70.marginYMm + 7 * 2.54, 1e-3, 'gridToMm(5,7).yMm exacto');

    const roundtrip = mmToGrid(p57.xMm, p57.yMm, spec50x70);
    assertEqual(roundtrip.col, 5, 'mmToGrid roundtrip col');
    assertEqual(roundtrip.row, 7, 'mmToGrid roundtrip row');

    // Etiquetas de filas/columnas
    assertEqual(getRowLabel(0), 'A', 'Fila 0 -> A');
    assertEqual(getRowLabel(25), 'Z', 'Fila 25 -> Z');
    assertEqual(getRowLabel(26), 'AA', 'Fila 26 -> AA');
    assertEqual(getColumnLabel(0), '1', 'Columna 0 -> 1');

    console.log('PASS: Test 1 — Catálogo comercial 2.54 mm (4 FR-4 + 3 Baquelita) y conversión gridToMm');
    passed++;
  }

  // ===========================================================================
  // TEST 2: Espejo exacto Top <-> Bottom y numeración dual de pines en 0/90/180/270°
  // ===========================================================================
  {
    const spec = getPerfboardSpecById('fr4-50x70');
    const boardCols = spec.cols; // 18

    const baseComp: PerfboardComponent = {
      instanceId: 'q_mod1',
      defId: 'semi_npn_2n2222',
      reference: 'Q1',
      label: 'Q1',
      col: 7,
      row: 10,
      rotation: 0,
      spanCols: 3,
      spanRows: 2,
      pins: [
        { pinNumber: 1, pinId: 'E', pinLabel: 'E', dCol: -1, dRow: 0, netName: 'GND' },
        { pinNumber: 2, pinId: 'B', pinLabel: 'B', dCol: 0, dRow: 0, netName: 'SIG_BASE' },
        { pinNumber: 3, pinId: 'C', pinLabel: 'C', dCol: 1, dRow: 0, netName: 'OUT_COL' },
        { pinNumber: 4, pinId: 'VCC', pinLabel: 'VCC', dCol: -1, dRow: 1, netName: 'VCC' },
        { pinNumber: 5, pinId: 'GND', pinLabel: 'GND', dCol: 1, dRow: 1, netName: 'GND' },
      ],
    };

    // Verificar involución del espejo horizontal
    for (let c = 0; c < boardCols; c += 1) {
      const mirrored = mirrorColForView(c, 'bottom', boardCols);
      assertEqual(mirrored, boardCols - 1 - c, `mirrorColForView bottom col=${c}`);
      assertEqual(
        mirrorColForView(mirrored, 'bottom', boardCols),
        c,
        `Doble espejo horizontal restaura col=${c}`,
      );
    }

    const rotations: Array<0 | 90 | 180 | 270> = [0, 90, 180, 270];
    for (const rot of rotations) {
      const comp: PerfboardComponent = { ...baseComp, rotation: rot };
      const topPins = getPinCoordinates(comp, 'top', boardCols, spec);
      const bottomPins = getPinCoordinates(comp, 'bottom', boardCols, spec);

      assertEqual(topPins.length, comp.pins.length, `rot=${rot}° topPins.length`);
      assertEqual(bottomPins.length, comp.pins.length, `rot=${rot}° bottomPins.length`);

      for (let i = 0; i < topPins.length; i += 1) {
        const tp = topPins[i];
        const bp = bottomPins[i];

        assertEqual(tp.viewCol, tp.topCol, `rot=${rot}° pin ${tp.pinNumber} top viewCol === topCol`);
        assertEqual(tp.viewRow, tp.topRow, `rot=${rot}° pin ${tp.pinNumber} top viewRow === topRow`);

        assertEqual(bp.topCol, tp.topCol, `rot=${rot}° pin ${tp.pinNumber} conserva topCol físico`);
        assertEqual(bp.topRow, tp.topRow, `rot=${rot}° pin ${tp.pinNumber} conserva topRow físico`);
        assertEqual(
          bp.viewCol,
          boardCols - 1 - tp.topCol,
          `rot=${rot}° pin ${tp.pinNumber} espejo exacto viewCol === boardCols - 1 - topCol`,
        );
        assertEqual(bp.viewRow, tp.topRow, `rot=${rot}° pin ${tp.pinNumber} viewRow === topRow`);

        assertEqual(bp.pinNumber, tp.pinNumber, `rot=${rot}° pinNumber sincronizado`);
        assertEqual(bp.pinId, tp.pinId, `rot=${rot}° pinId sincronizado`);
        assertEqual(bp.pinLabel, tp.pinLabel, `rot=${rot}° pinLabel (${tp.pinLabel}) sincronizado`);
        assertEqual(bp.netName, tp.netName, `rot=${rot}° netName sincronizado`);
      }
    }

    console.log('PASS: Test 2 — Espejo horizontal exacto Top <-> Bottom y numeración dual sincronizada en 0°/90°/180°/270°');
    passed++;
  }

  // ===========================================================================
  // TEST 3: Reglas de conexión y detección de cortocircuitos (detectPerfboardShorts)
  // ===========================================================================
  {
    const baseComponents: PerfboardComponent[] = [
      {
        instanceId: 'u_pins',
        defId: 'generic_header',
        reference: 'J1',
        label: 'J1',
        col: 0,
        row: 0,
        rotation: 0,
        spanCols: 7,
        spanRows: 7,
        pins: [
          { pinNumber: 1, pinId: 'P1', pinLabel: 'VCC1', dCol: 2, dRow: 2, netName: 'VCC' },
          { pinNumber: 2, pinId: 'P2', pinLabel: 'VCC2', dCol: 6, dRow: 6, netName: 'VCC' },
          { pinNumber: 3, pinId: 'P3', pinLabel: 'GND1', dCol: 2, dRow: 6, netName: 'GND' },
          { pinNumber: 4, pinId: 'P4', pinLabel: 'GND2', dCol: 6, dRow: 2, netName: 'GND' },
          { pinNumber: 5, pinId: 'P5', pinLabel: 'SIG', dCol: 4, dRow: 4, netName: 'SIG' },
          { pinNumber: 6, pinId: 'P6', pinLabel: 'VCC3', dCol: 2, dRow: 4, netName: 'VCC' },
          { pinNumber: 7, pinId: 'P7', pinLabel: 'VCC4', dCol: 6, dRow: 4, netName: 'VCC' },
        ],
      },
    ];

    const makeState = (wires: PerfboardWire[]): PerfboardDocumentState => ({
      ...createDefaultPerfboardState('fr4-50x70'),
      components: baseComponents,
      wires,
    });

    // 3a) Dos cables `enamel_wire` de redes distintas que se cruzan en X (y pasan por encima de SIG) -> 0 alertas
    const enamelCrossAlerts = detectPerfboardShorts(
      makeState([
        { id: 'ew1', type: 'enamel_wire', fromCol: 2, fromRow: 2, toCol: 6, toRow: 6, netName: 'VCC' },
        { id: 'ew2', type: 'enamel_wire', fromCol: 2, fromRow: 6, toCol: 6, toRow: 2, netName: 'GND' },
      ]),
    );
    assertEqual(
      enamelCrossAlerts.length,
      0,
      'Dos enamel_wire de redes distintas que se cruzan en X producen 0 alertas de corto',
    );

    // 3b) Dos puentes `solder_bridge` de redes distintas que se cruzan en X -> detecta alerta de corto
    const solderCrossState: PerfboardDocumentState = {
      ...createDefaultPerfboardState('fr4-50x70'),
      components: [
        {
          instanceId: 'j_cross',
          defId: 'generic_header',
          reference: 'J2',
          label: 'J2',
          col: 0,
          row: 0,
          rotation: 0,
          spanCols: 7,
          spanRows: 7,
          pins: [
            { pinNumber: 1, pinId: 'P1', pinLabel: 'VCC1', dCol: 2, dRow: 2, netName: 'VCC' },
            { pinNumber: 2, pinId: 'P2', pinLabel: 'VCC2', dCol: 6, dRow: 6, netName: 'VCC' },
            { pinNumber: 3, pinId: 'P3', pinLabel: 'GND1', dCol: 2, dRow: 6, netName: 'GND' },
            { pinNumber: 4, pinId: 'P4', pinLabel: 'GND2', dCol: 6, dRow: 2, netName: 'GND' },
          ],
        },
      ],
      wires: [
        { id: 'sb1', type: 'solder_bridge', fromCol: 2, fromRow: 2, toCol: 6, toRow: 6, netName: 'VCC' },
        { id: 'sb2', type: 'solder_bridge', fromCol: 2, fromRow: 6, toCol: 6, toRow: 2, netName: 'GND' },
      ],
    };
    const solderCrossAlerts = detectPerfboardShorts(solderCrossState);
    assert(solderCrossAlerts.length >= 1, 'Dos solder_bridge de redes distintas en X generan alerta de corto');
    assert(
      solderCrossAlerts.some(
        (a) =>
          a.wireIds.includes('sb1') &&
          a.wireIds.includes('sb2') &&
          a.nets[0] === 'GND' &&
          a.nets[1] === 'VCC',
      ),
      'Alerta de cruce en X identifica ambos solder_bridge y las redes GND/VCC',
    );

    // 3c) Un `solder_bridge` que pasa sobre un pad ocupado de otra red (SIG en 4,4) -> detecta corto
    const solderOverPadAlerts = detectPerfboardShorts(
      makeState([
        { id: 'sb_over', type: 'solder_bridge', fromCol: 2, fromRow: 4, toCol: 6, toRow: 4, netName: 'VCC' },
      ]),
    );
    assert(
      solderOverPadAlerts.length >= 1,
      'Un solder_bridge que pasa sobre un pad de otra red genera alerta de corto',
    );
    assert(
      solderOverPadAlerts.some(
        (a) =>
          a.wireIds.includes('sb_over') &&
          a.col === 4 &&
          a.row === 4 &&
          a.nets[0] === 'SIG' &&
          a.nets[1] === 'VCC',
      ),
      'Alerta de solder_bridge sobre pad intermedio señala (4,4) y redes SIG/VCC',
    );

    // 3d) Un `enamel_wire` que conecta explícitamente dos pines de redes distintas -> detecta corto
    const enamelDirectShortAlerts = detectPerfboardShorts(
      makeState([
        { id: 'ew_short', type: 'enamel_wire', fromCol: 2, fromRow: 2, toCol: 6, toRow: 2 },
      ]),
    );
    assert(
      enamelDirectShortAlerts.length >= 1,
      'Un enamel_wire conectando pines de redes distintas (VCC y GND) genera alerta de corto',
    );
    assert(
      enamelDirectShortAlerts.some(
        (a) =>
          a.wireIds.includes('ew_short') &&
          a.nets[0] === 'GND' &&
          a.nets[1] === 'VCC',
      ),
      'Alerta de enamel_wire en corto identifica redes GND y VCC',
    );

    console.log('PASS: Test 3 — Reglas de conexión y detección de cortocircuitos (enamel_wire vs solder_bridge)');
    passed++;
  }

  // ===========================================================================
  // TEST 4: Ratsnest dinámico, importPerfboardFromSchematic y perfboardToPcb3DState
  // ===========================================================================
  {
    // 4a) Ratsnest dinámico: desaparece al añadir enamel_wire / solder_bridge
    const ratsState: PerfboardDocumentState = {
      boardId: 'fr4-40x60',
      components: [
        {
          instanceId: 'c1',
          defId: 'passive_resistor',
          reference: 'R1',
          label: 'R1',
          col: 3,
          row: 3,
          rotation: 0,
          spanCols: 5,
          spanRows: 1,
          pins: [
            { pinNumber: 1, pinId: 'P1', pinLabel: 'P1', dCol: -2, dRow: 0, netName: 'VCC' },
            { pinNumber: 2, pinId: 'P2', pinLabel: 'P2', dCol: 2, dRow: 0, netName: 'GND' },
          ],
        },
        {
          instanceId: 'c2',
          defId: 'disp_led_red',
          reference: 'D1',
          label: 'D1',
          col: 3,
          row: 8,
          rotation: 0,
          spanCols: 5,
          spanRows: 1,
          pins: [
            { pinNumber: 1, pinId: 'A', pinLabel: 'A', dCol: -2, dRow: 0, netName: 'VCC' },
            { pinNumber: 2, pinId: 'K', pinLabel: 'K', dCol: 2, dRow: 0, netName: 'GND' },
          ],
        },
      ],
      wires: [],
    };

    const ratsInitial = computePerfboardRatsnest(ratsState);
    assertEqual(ratsInitial.length, 2, 'Ratsnest inicial reporta 2 conexiones pendientes (VCC y GND)');
    assert(ratsInitial.some((e) => e.netName === 'VCC'), 'Ratsnest inicial incluye red VCC');
    assert(ratsInitial.some((e) => e.netName === 'GND'), 'Ratsnest inicial incluye red GND');

    // Conectar VCC con enamel_wire: (1,3) -> (1,8)
    const ratsAfterVcc = computePerfboardRatsnest({
      ...ratsState,
      wires: [
        { id: 'w_vcc', type: 'enamel_wire', fromCol: 1, fromRow: 3, toCol: 1, toRow: 8, netName: 'VCC' },
      ],
    });
    assertEqual(ratsAfterVcc.length, 1, 'Al cablear VCC queda solo 1 conexión pendiente');
    assertEqual(ratsAfterVcc[0].netName, 'GND', 'El enlace pendiente restante es GND');

    // Conectar GND con solder_bridge: (5,3) -> (5,8)
    const ratsAfterAll = computePerfboardRatsnest({
      ...ratsState,
      wires: [
        { id: 'w_vcc', type: 'enamel_wire', fromCol: 1, fromRow: 3, toCol: 1, toRow: 8, netName: 'VCC' },
        { id: 'w_gnd', type: 'solder_bridge', fromCol: 5, fromRow: 3, toCol: 5, toRow: 8, netName: 'GND' },
      ],
    });
    assertEqual(ratsAfterAll.length, 0, 'Al cablear VCC y GND el ratsnest llega a 0 pendientes');

    // 4b) importPerfboardFromSchematic con circuito real (batería + R + LED + instrumento virtual excluido)
    const catalog = buildCatalogMap();
    const schematicComponents: PlacedComponent[] = [
      { instanceId: 'bt1', defId: 'source_battery', label: 'BT1', x: 80, y: 120, rotation: 0, params: { voltageV: 9 } },
      { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 240, y: 120, rotation: 0, params: { resistanceOhm: 330 } },
      { instanceId: 'led1', defId: 'disp_led_red', label: 'LED1', x: 400, y: 120, rotation: 0, params: { color: '#EF4444' } },
      { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 80, y: 240, rotation: 0, params: {} },
      { instanceId: 'gnd2', defId: 'source_gnd', label: 'GND2', x: 400, y: 240, rotation: 0, params: {} },
      { instanceId: 'dmm1', defId: 'inst_multimeter_digital', label: 'TESTER', x: 300, y: 300, rotation: 0, params: {} },
    ];
    const schematicWires: CircuitWire[] = [
      { id: 'sw1', fromCompId: 'bt1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
      { id: 'sw2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
      { id: 'sw3', fromCompId: 'bt1', fromPinId: 'NEG', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'sw4', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd2', toPinId: 'GND', color: '#1E293B' },
      { id: 'sw5', fromCompId: 'dmm1', fromPinId: 'POS', toCompId: 'r1', toPinId: 'P2', color: '#EF4444' },
    ];

    const selectedBoardId = 'fr4-40x60';
    const selectedSpec = getPerfboardSpecById(selectedBoardId);
    const imported = importPerfboardFromSchematic({
      components: schematicComponents,
      wires: schematicWires,
      catalogMap: catalog,
      boardId: selectedBoardId,
    });

    assertEqual(imported.boardId, selectedBoardId, 'importPerfboardFromSchematic respeta boardId seleccionado');
    assertEqual(
      imported.components.length,
      3,
      'Solo importa los 3 componentes físicos (BT1, R1, LED1), excluyendo Tester y símbolos GND',
    );
    assert(
      !imported.components.some((c) => c.defId === 'inst_multimeter_digital' || c.defId === 'source_gnd'),
      'Instrumento virtual y símbolos Power/GND no aparecen en la placa perforada',
    );

    // Todos los componentes y pines están en coordenadas enteras dentro de la placa
    const importedNets = new Set<string>();
    for (const comp of imported.components) {
      assert(Number.isInteger(comp.col) && Number.isInteger(comp.row), `Origen de ${comp.reference} es entero`);
      const worldPins = getPinCoordinates(comp, 'top', selectedSpec.cols, selectedSpec);
      for (const wp of worldPins) {
        assert(Number.isInteger(wp.topCol) && Number.isInteger(wp.topRow), `Pin ${wp.reference}.${wp.pinLabel} entero`);
        assert(
          wp.topCol >= 0 && wp.topCol < selectedSpec.cols && wp.topRow >= 0 && wp.topRow < selectedSpec.rows,
          `Pin ${wp.reference}.${wp.pinLabel} dentro de los límites ${selectedSpec.cols}x${selectedSpec.rows}`,
        );
        if (wp.netName) importedNets.add(wp.netName);
      }
    }
    assert(importedNets.has('GND'), 'Red GND conservada tras importar desde esquemático');
    assertEqual(importedNets.size, 3, 'Se conservan las 3 redes eléctricas del circuito');

    const importedRats = computePerfboardRatsnest(imported);
    assertEqual(importedRats.length, 3, 'Ratsnest de circuito importado reporta las 3 conexiones pendientes');

    // 4c) perfboardToPcb3DState produce un PcbDocumentState con dimensiones exactas y placements en 2.54 mm
    const importedWithWire: PerfboardDocumentState = {
      ...imported,
      wires: [
        {
          id: 'pw1',
          type: 'enamel_wire',
          fromCol: importedRats[0].fromCol,
          fromRow: importedRats[0].fromRow,
          toCol: importedRats[0].toCol,
          toRow: importedRats[0].toRow,
          netName: importedRats[0].netName,
        },
      ],
    };

    const pcb3d = perfboardToPcb3DState(importedWithWire, catalog);
    assertEqual(pcb3d.board.widthMm, selectedSpec.widthMm, 'Pcb3D widthMm coincide con la placa perforada');
    assertEqual(pcb3d.board.heightMm, selectedSpec.heightMm, 'Pcb3D heightMm coincide con la placa perforada');
    assertEqual(pcb3d.board.gridMm, PERFBOARD_PITCH_MM, 'Pcb3D gridMm === 2.54');
    assertEqual(pcb3d.board.layerCount, 2, 'Placa FR-4 doble cara mapea a layerCount=2');
    assertEqual(pcb3d.placements.length, imported.components.length, 'Pcb3D conserva todos los placements');
    assertEqual(pcb3d.tracks.length, 1, 'Pcb3D convierte los cables de perfboard en pistas');

    for (const comp of imported.components) {
      const placement = pcb3d.placements.find((p) => p.instanceId === comp.instanceId);
      assert(placement, `Placement 3D presente para ${comp.instanceId}`);
      if (placement) {
        const expectedMm = gridToMm(comp.col, comp.row, selectedSpec);
        assertAlmostEqual(placement.xMm, expectedMm.xMm, 1e-3, `Placement ${comp.reference} xMm en rejilla 2.54 mm`);
        assertAlmostEqual(placement.yMm, expectedMm.yMm, 1e-3, `Placement ${comp.reference} yMm en rejilla 2.54 mm`);
      }
    }

    // También validar placa baquelita 1 cara en 3D
    const bakSpec = getPerfboardSpecById('bak-70x90');
    const bakPcb3d = perfboardToPcb3DState({ ...imported, boardId: bakSpec.id }, catalog);
    assertEqual(bakPcb3d.board.widthMm, 70, 'Baquelita 70x90 widthMm en 3D');
    assertEqual(bakPcb3d.board.heightMm, 90, 'Baquelita 70x90 heightMm en 3D');
    assertEqual(bakPcb3d.board.layerCount, 1, 'Baquelita una cara mapea a layerCount=1');

    console.log('PASS: Test 4 — Ratsnest dinámico, importación desde esquemático y puente a Vista 3D');
    passed++;
  }

  console.log(`\nResultado Perfboard Engine Tests: ${passed}/4 pruebas aprobadas.`);
  return { passed, total: 4 };
}

const nodeProcess = (globalThis as { process?: NodeProcessLike }).process;
if (nodeProcess?.env?.RUN_PERFBOARD_TESTS === '1') {
  try {
    runPerfboardEngineTests();
  } catch (err) {
    console.error(err);
    if (nodeProcess) nodeProcess.exitCode = 1;
  }
}
