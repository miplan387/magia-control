import type { TeacherClassroomReport, TeacherStudentRow } from './api';

function escapeCsv(val: string | number | null | undefined): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function pacingText(st: TeacherStudentRow): string {
  if (!st.pacing) return 'Sin calendario';
  if (st.pacing.status === 'ON_TRACK') return 'Al día';
  if (st.pacing.status === 'SLIGHTLY_BEHIND') return 'Leve atraso (-1)';
  return `En riesgo (-${st.pacing.behindBy})`;
}

/**
 * Descarga el Boletín / Acta oficial del aula en CSV con desglose por Lapso/Trimestre y escala legal.
 */
export function downloadClassroomCsv(
  classroom: TeacherClassroomReport,
  students: TeacherStudentRow[],
) {
  const termNames = (classroom.calendar?.termsConfig || []).map((t) => t.name);

  const headers = [
    'Cédula',
    'Nombre Completo',
    'Edad',
    'Año Escolar',
    'Sección',
    'Institución',
    ...termNames.map((t) => `${t} (Escala Legal)`),
    'Promedio (%)',
    'Nota Final Legal',
    'Ritmo / Semáforo',
    'Lección Actual',
    'Aprobadas',
    'Intentos Quiz',
    'Insignias',
    'Estado Legal',
  ];

  const rows = students.map((s) => {
    const termCells = termNames.map((name) => {
      const found = s.termGrades?.find((tg) => tg.termName === name);
      return found ? found.legalGrade.formatted : '—';
    });
    const legalFinal = s.finalLegalGrade ? s.finalLegalGrade.formatted : `${s.averageScore}%`;
    const legalStatus = s.finalLegalGrade
      ? s.finalLegalGrade.passed
        ? 'Aprobado'
        : 'Reprobado'
      : s.status;

    return [
      s.nationalId,
      s.fullName,
      s.age ?? '',
      s.schoolYear,
      s.section,
      s.institution,
      ...termCells,
      `${s.averageScore}%`,
      legalFinal,
      pacingText(s),
      `L${s.currentLessonNumber}: ${s.currentLessonTitle}`,
      `${s.approvedLessons}/${s.totalLessons}`,
      s.totalAttempts,
      s.badges.map((b) => b.title).join('; ') || 'Ninguna',
      legalStatus,
    ]
      .map(escapeCsv)
      .join(',');
  });

  const bom = '\uFEFF';
  const csvContent = `${bom}${headers.map(escapeCsv).join(',')}\n${rows.join('\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Acta_${classroom.code}_${classroom.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Abre una vista oficial imprimible / exportable a PDF del Boletín por Lapso y Escala Legal (100% cliente).
 */
export function openPrintableGradebookPdf(
  classroom: TeacherClassroomReport,
  students: TeacherStudentRow[],
): boolean {
  const win = window.open('', '_blank', 'width=1120,height=780');
  if (!win) return false;

  const today = new Date().toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const cal = classroom.calendar;
  const termHeaders = (cal?.termsConfig || []).map((t) => `<th>${escapeHtml(t.name)}</th>`).join('');
  const passingPct = cal?.passingPercent ?? 70;

  const avgClass =
    students.length > 0
      ? Math.round(students.reduce((acc, s) => acc + s.averageScore, 0) / students.length)
      : 0;
  const approvedCount = students.filter((s) =>
    s.finalLegalGrade ? s.finalLegalGrade.passed : s.status === 'Aprobado',
  ).length;

  const rowsHtml = students
    .map((s, idx) => {
      const termCells = (cal?.termsConfig || [])
        .map((t) => {
          const tg = s.termGrades?.find((x) => x.termName === t.name);
          return `<td style="text-align:center;">${tg ? escapeHtml(tg.legalGrade.formatted) : '—'}</td>`;
        })
        .join('');

      const legalFinal = s.finalLegalGrade ? s.finalLegalGrade.formatted : `${s.averageScore}%`;
      const isPassed = s.finalLegalGrade
        ? s.finalLegalGrade.passed
        : s.averageScore >= passingPct;

      return `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(s.nationalId)}</strong></td>
        <td>${escapeHtml(s.fullName)}</td>
        <td>${escapeHtml(s.schoolYear)} ${s.section && s.section !== '—' ? `(${escapeHtml(s.section)})` : ''}</td>
        ${termCells}
        <td style="text-align:center; font-weight:800; color:${isPassed ? '#047857' : '#B91C1C'};">${escapeHtml(legalFinal)}</td>
        <td style="text-align:center;">${escapeHtml(pacingText(s))}</td>
        <td>${s.approvedLessons}/${s.totalLessons}</td>
        <td style="font-weight:800; color:${isPassed ? '#047857' : '#B91C1C'};">${isPassed ? 'Aprobado' : 'Reprobado'}</td>
      </tr>
    `;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Boletín Oficial MagIA-Control — ${escapeHtml(classroom.name)} (${escapeHtml(classroom.code)})</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    body { font-family: 'Segoe UI', system-ui, sans-serif; color: #042F2E; margin: 0; padding: 18px; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #0D9488; padding-bottom: 10px; margin-bottom: 14px; }
    .brand { font-size: 20px; font-weight: 900; }
    .brand span { color: #0D9488; }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; background: #F0FDFA; border: 1px solid #99F6E4; padding: 10px 14px; border-radius: 8px; font-size: 12px; }
    .summary strong { display: block; color: #0F766E; font-size: 10px; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { background: #042F2E; color: #F0FDFB; text-align: left; padding: 8px; font-size: 10px; text-transform: uppercase; }
    td { border: 1px solid #CBD5E1; padding: 7px 8px; }
    tr:nth-child(even) td { background: #F8FAFC; }
    .footer { margin-top: 22px; display: flex; justify-content: space-between; font-size: 11.5px; color: #335C5A; }
    .sign { border-top: 1px solid #0F766E; width: 220px; text-align: center; padding-top: 4px; }
    .no-print { margin-bottom: 12px; }
    .btn { background: #0D9488; color: #fff; border: none; padding: 8px 16px; border-radius: 7px; font-weight: 700; cursor: pointer; }
    @media print { .no-print { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="no-print">
    <button class="btn" onclick="window.print()">🖨️ Imprimir / Guardar Boletín en PDF</button>
  </div>
  <div class="header">
    <div>
      <div class="brand"><span>MagIA</span>-Control · Boletín Oficial por Cortes y Escala Legal</div>
      <div style="font-size:12px; color:#335C5A;">${escapeHtml(cal?.name || 'Evaluación Estándar MagIA-Control')} · Electrónica Básica y Aplicada (12 Lecciones)</div>
    </div>
    <div style="text-align:right; font-size:12px;">
      <div><strong>Fecha de emisión:</strong> ${today}</div>
      <div><strong>Código de Aula:</strong> ${escapeHtml(classroom.code)}</div>
    </div>
  </div>

  <div class="summary">
    <div><strong>Aula / Nivel</strong>${escapeHtml(classroom.name)} (${escapeHtml(classroom.gradeLevel)})</div>
    <div><strong>Escala / Mínima Legal</strong>${escapeHtml(cal ? `${cal.countryPreset} · Mín. ${cal.passingPercent}%` : 'Porcentaje 0–100% (Mín. 70%)')}</div>
    <div><strong>Estudiantes Inscritos</strong>${students.length} (${approvedCount} aprobados)</div>
    <div><strong>Promedio del Aula</strong>${avgClass}% ${cal ? `· ${cal.lessonsPerWeek} lecc/sem` : ''}</div>
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Cédula</th>
        <th>Estudiante</th>
        <th>Año / Sec.</th>
        ${termHeaders}
        <th>Nota Final</th>
        <th>Ritmo</th>
        <th>Avance</th>
        <th>Resultado</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || `<tr><td colspan="${8 + (cal?.termsConfig?.length || 0)}" style="text-align:center; padding:16px;">Sin estudiantes registrados en esta aula.</td></tr>`}
    </tbody>
  </table>

  <div class="footer">
    <div>Documento oficial generado por <strong>MagIA-Control</strong> · Plataforma Didáctica y Desarrollo de Proyectos.</div>
    <div class="sign">Firma del Docente / Dirección Académica</div>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  setTimeout(() => win.print(), 350);
  return true;
}
