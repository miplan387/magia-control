export interface RubricConfig {
  schoolName: string;
  teacherName: string;
  projectTitle: string;
  gradeLevel: string;
  criteria: Array<{
    name: string;
    weight: number;
    excellent: string;
    good: string;
    developing: string;
  }>;
}

export const DEFAULT_RUBRIC_CRITERIA: RubricConfig['criteria'] = [
  {
    name: 'Funcionamiento Electrónico y Programación',
    weight: 35,
    excellent: 'Circuito y firmware funcionan de forma estable, sin cortocircuitos ni bloqueos.',
    good: 'Funciona con ajustes menores o pequeñas inconsistencias en sensores/actuadores.',
    developing: 'El prototipo no logra encender o presenta errores críticos de lógica/cableado.',
  },
  {
    name: 'Carcasa 3D, Materiales y Acabado (Sin Cartón)',
    weight: 25,
    excellent: 'Carcasa diseñada en 3D (PLA) o acrílico/MDF limpio, cableado ordenado y seguro.',
    good: 'Estructura funcional y firme, aunque con detalles estéticos o de fijación por pulir.',
    developing: 'Acabado frágil (cartón sin estructura) o cables expuestos con riesgo eléctrico.',
  },
  {
    name: 'Documentación Técnica (Esquemático + BOM)',
    weight: 20,
    excellent: 'Incluye esquemático limpio, lista de materiales con costos y explicación de pines.',
    good: 'Presenta esquemático o BOM parcial con la mayoría de componentes identificados.',
    developing: 'Sin diagrama de conexiones ni lista clara de materiales utilizados.',
  },
  {
    name: 'Exposición, Seguridad y Trabajo en Equipo',
    weight: 20,
    excellent: 'Explica el principio físico (Ley de Ohm/PWM), demuestra seguridad y responde preguntas.',
    good: 'Exposición clara del proyecto con dominio parcial de los fundamentos técnicos.',
    developing: 'Dificultad para explicar cómo funciona el circuito o normas de seguridad.',
  },
];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Genera una rúbrica imprimible / exportable a PDF 100% en el navegador (0% carga en servidor).
 */
export function openPrintableRubricPdf(config: RubricConfig): boolean {
  const win = window.open('', '_blank', 'width=960,height=780');
  if (!win) return false;

  const today = new Date().toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const rowsHtml = config.criteria
    .map(
      (c) => `
      <tr>
        <td><strong>${escapeHtml(c.name)}</strong><div class="weight">${c.weight}%</div></td>
        <td>${escapeHtml(c.excellent)}</td>
        <td>${escapeHtml(c.good)}</td>
        <td>${escapeHtml(c.developing)}</td>
        <td class="score-cell">___ / ${c.weight}</td>
      </tr>
    `,
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Rúbrica MagIA-Control — ${escapeHtml(config.projectTitle)}</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #042F2E; margin: 0; padding: 20px; background: #FFFFFF; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #0D9488; padding-bottom: 12px; margin-bottom: 16px; }
    .brand { font-size: 20px; font-weight: 900; color: #042F2E; }
    .brand span { background: linear-gradient(90deg, #0D9488 0%, #C026D3 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    .meta { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; background: #F0FDFA; padding: 12px; border-radius: 8px; border: 1px solid #99F6E4; font-size: 12px; }
    .meta strong { display: block; color: #0F766E; font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #042F2E; color: #F0FDFB; text-align: left; padding: 10px; font-size: 11px; text-transform: uppercase; }
    td { border: 1px solid #CBD5E1; padding: 10px; vertical-align: top; line-height: 1.45; }
    tr:nth-child(even) td { background: #F8FAFC; }
    .weight { display: inline-block; margin-top: 4px; padding: 2px 8px; border-radius: 99px; background: #CCFBF1; color: #0F766E; font-weight: 800; font-size: 11px; }
    .score-cell { text-align: center; font-weight: 800; white-space: nowrap; }
    .footer { margin-top: 18px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 12px; }
    .sign-line { border-top: 1px solid #0F766E; width: 220px; padding-top: 4px; text-align: center; color: #335C5A; }
    .no-print { margin-bottom: 14px; display: flex; gap: 10px; }
    .btn { background: linear-gradient(135deg, #0D9488 0%, #0284C7 100%); color: #fff; border: none; padding: 9px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; }
    .brand-footer { margin-top: 14px; padding-top: 8px; border-top: 1px dashed #99F6E4; text-align: center; font-size: 10.5px; color: #335C5A; }
    @media print { .no-print { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="no-print">
    <button class="btn" onclick="window.print()">🖨️ Imprimir / Guardar como PDF</button>
  </div>
  <div class="header">
    <div>
      <div class="brand"><span>MagIA</span>-Control · Rúbrica Oficial de Evaluación STEM</div>
      <div style="font-size: 12px; color: #335C5A;">Plataforma Didáctica y Desarrollo de Proyectos · Robótica, Electrónica y Diseño 3D</div>
    </div>
    <div style="text-align: right; font-size: 12px; color: #334155;">
      <div><strong>Fecha:</strong> ${today}</div>
      <div><strong>Escala:</strong> 0 – 100 puntos</div>
    </div>
  </div>

  <div class="meta">
    <div><strong>Institución / Colegio</strong>${escapeHtml(config.schoolName || 'Institución Educativa')}</div>
    <div><strong>Docente Evaluador</strong>${escapeHtml(config.teacherName || 'Docente STEM')}</div>
    <div><strong>Proyecto / Unidad</strong>${escapeHtml(config.projectTitle || 'Proyecto Electrónico')}</div>
    <div><strong>Grado / Nivel</strong>${escapeHtml(config.gradeLevel || 'Secundaria')}</div>
  </div>

  <div style="margin-bottom: 12px; font-size: 12px;">
    <strong>Estudiante(s):</strong> _______________________________________________________________________ &nbsp;&nbsp;
    <strong>Grupo / Aula:</strong> ______________________
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 19%;">Criterio y Peso</th>
        <th style="width: 24%;">Sobresaliente (90–100%)</th>
        <th style="width: 24%;">Satisfactorio (70–89%)</th>
        <th style="width: 23%;">En Proceso (&lt;70%)</th>
        <th style="width: 10%; text-align: center;">Puntaje</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
      <tr>
        <td colspan="4" style="text-align: right; font-weight: 800; background: #F0F6FF;">CALIFICACIÓN FINAL TOTAL</td>
        <td class="score-cell" style="background: #F0F6FF; font-size: 14px;">___ / 100</td>
      </tr>
    </tbody>
  </table>

  <div class="footer">
    <div style="max-width: 480px; color: #475569;">
      <strong>Observaciones del Docente:</strong><br/>
      ________________________________________________________________________________<br/>
      ________________________________________________________________________________
    </div>
    <div class="sign-line">Firma del Docente</div>
    <div class="sign-line">Firma del Representante / Alumno</div>
  </div>
  <div class="brand-footer">
    Documento generado con <strong>MagIA-Control</strong> — Plataforma Didáctica y Desarrollo de Proyectos
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  setTimeout(() => win.print(), 350);
  return true;
}
