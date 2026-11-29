// =============================================================================
// GENERADOR DE LISTA DE MATERIALES (BOM) CON FOOTPRINTS KICAD Y EXPORTACIÓN CSV
// Sanitización OWASP anti-CSV-injection incluida.
// =============================================================================

import type { ElectronicComponentDef, PlacedComponent } from './electronicComponentsCatalog';
import { COMPONENT_CATEGORY_META } from './electronicComponentsCatalog';
import { formatComponentValue, resolveKiCadFootprint } from './kicadExporter';

export interface BomRow {
  key: string;
  references: string[];
  quantity: number;
  name: string;
  value: string;
  categoryLabel: string;
  footprint: string;
  isVirtualInstrument: boolean;
}

export interface BomReport {
  physicalParts: BomRow[];
  virtualInstruments: BomRow[];
  totalPhysicalCount: number;
  totalUniqueParts: number;
  generatedAt: string;
}

function sanitizeCsvCell(raw: string): string {
  const cleaned = String(raw ?? '').replace(/[\r\n]+/g, ' ').trim();
  // OWASP CSV Injection defense: neutralizar prefijos de fórmula
  const safe = /^[=+\-@]/.test(cleaned) ? `'${cleaned}` : cleaned;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function generateBomFromCircuit(
  components: PlacedComponent[],
  catalogMap: Map<string, ElectronicComponentDef>,
): BomReport {
  const physicalMap = new Map<string, BomRow>();
  const instrumentMap = new Map<string, BomRow>();

  for (const comp of components) {
    const def = catalogMap.get(comp.defId);
    if (!def) continue;
    // Los nodos de empalme eléctrico y referencias GND no son componentes físicos comprables
    if (def.symbolType === 'junction' || def.symbolType === 'gnd') continue;

    const value = formatComponentValue(comp, def);
    const footprint = resolveKiCadFootprint(def);
    const isInstrument = def.category === 'INSTRUMENTS';
    const groupKey = `${def.id}::${value}::${footprint}`;
    const targetMap = isInstrument ? instrumentMap : physicalMap;

    const existing = targetMap.get(groupKey);
    if (existing) {
      existing.quantity += 1;
      existing.references.push(comp.label);
    } else {
      targetMap.set(groupKey, {
        key: groupKey,
        references: [comp.label],
        quantity: 1,
        name: def.name,
        value,
        categoryLabel: COMPONENT_CATEGORY_META[def.category]?.label || def.category,
        footprint,
        isVirtualInstrument: isInstrument,
      });
    }
  }

  const physicalParts = Array.from(physicalMap.values()).sort((a, b) =>
    a.references[0].localeCompare(b.references[0], undefined, { numeric: true }),
  );
  const virtualInstruments = Array.from(instrumentMap.values()).sort((a, b) =>
    a.references[0].localeCompare(b.references[0], undefined, { numeric: true }),
  );

  const totalPhysicalCount = physicalParts.reduce((acc, r) => acc + r.quantity, 0);

  return {
    physicalParts,
    virtualInstruments,
    totalPhysicalCount,
    totalUniqueParts: physicalParts.length,
    generatedAt: new Date().toISOString(),
  };
}

export function exportBomToCsv(report: BomReport, projectName = 'MagIA-Control'): string {
  const header = ['Referencias', 'Cantidad', 'Componente', 'Valor', 'Categoría', 'Footprint KiCad'].map(
    sanitizeCsvCell,
  );
  const safeProjectTitle = projectName.replace(/[\r\n]+/g, ' ').replace(/^[=+\-@]+/, '').trim();
  const rows: string[] = [
    `# BOM MagIA-Control - ${safeProjectTitle}`,
    header.join(','),
  ];

  for (const part of report.physicalParts) {
    rows.push(
      [
        part.references.join(' '),
        String(part.quantity),
        part.name,
        part.value,
        part.categoryLabel,
        part.footprint,
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}
