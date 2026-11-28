import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import PictureAsPdfRoundedIcon from '@mui/icons-material/PictureAsPdfRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import type { PacingEvaluation, TeacherClassroomReport } from '../lib/api';
import { downloadClassroomCsv, openPrintableGradebookPdf } from '../lib/gradebookExport';

interface TeacherGradebookPanelProps {
  isAuthenticated: boolean;
  reports: TeacherClassroomReport[];
  newClassName: string;
  newClassGrade: string;
  onNewClassNameChange: (v: string) => void;
  onNewClassGradeChange: (v: string) => void;
  onCreateClassroom: (e: React.FormEvent) => void;
  onLoginClick: () => void;
  onFeedback: (msg: string) => void;
}

function renderPacingChip(pacing?: PacingEvaluation | null) {
  if (!pacing) {
    return <Chip size="small" label="Estándar" variant="outlined" sx={{ height: 22 }} />;
  }
  if (pacing.status === 'ON_TRACK') {
    return (
      <Tooltip title={pacing.message}>
        <Chip size="small" label="🟢 Al día" color="success" variant="outlined" sx={{ fontWeight: 800, height: 22 }} />
      </Tooltip>
    );
  }
  if (pacing.status === 'SLIGHTLY_BEHIND') {
    return (
      <Tooltip title={pacing.message}>
        <Chip size="small" label="🟡 -1 lecc." color="warning" variant="outlined" sx={{ fontWeight: 800, height: 22 }} />
      </Tooltip>
    );
  }
  return (
    <Tooltip title={pacing.message}>
      <Chip
        size="small"
        label={`🔴 -${pacing.behindBy} lecc.`}
        color="error"
        variant="outlined"
        sx={{ fontWeight: 800, height: 22 }}
      />
    </Tooltip>
  );
}

export const TeacherGradebookPanel: React.FC<TeacherGradebookPanelProps> = ({
  isAuthenticated,
  reports,
  newClassName,
  newClassGrade,
  onNewClassNameChange,
  onNewClassGradeChange,
  onCreateClassroom,
  onLoginClick,
  onFeedback,
}) => {
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>('');
  const [search, setSearch] = useState('');

  const activeClassroom = useMemo(() => {
    if (reports.length === 0) return null;
    return reports.find((r) => r.id === selectedClassroomId) || reports[0];
  }, [reports, selectedClassroomId]);

  const filteredStudents = useMemo(() => {
    if (!activeClassroom) return [];
    const q = search.trim().toLowerCase();
    if (!q) return activeClassroom.students;
    return activeClassroom.students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.nationalId.toLowerCase().includes(q) ||
        s.schoolYear.toLowerCase().includes(q),
    );
  }, [activeClassroom, search]);

  const handleExportPdf = () => {
    if (!activeClassroom) return;
    const ok = openPrintableGradebookPdf(activeClassroom, filteredStudents);
    if (!ok) {
      onFeedback('Permite ventanas emergentes para imprimir o guardar el boletín en PDF.');
    }
  };

  const activeCal = activeClassroom?.calendar;
  const termCols = activeCal?.termsConfig || [];

  return (
    <Paper sx={{ p: 3, borderRadius: 3.5, border: '1px solid rgba(0, 245, 212, 0.25)' }}>
      {/* Cabecera + Crear Aula */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 2,
          mb: 2.5,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <GroupsRoundedIcon color="secondary" sx={{ fontSize: 32 }} />
          <Box>
            <Typography variant="h6" fontWeight={900}>
              Panel Docente de Rendimiento, Boletines por Corte y Control de Aulas
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Consulta fichas (Cédula, Edad, Año/Sección), notas por Lapso/Trimestre en escala legal, semáforo de ritmo y exporta actas CSV/PDF.
            </Typography>
          </Box>
        </Box>

        {isAuthenticated ? (
          <Box component="form" onSubmit={onCreateClassroom} sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <TextField
              size="small"
              placeholder="Ej. Electrónica 3.º A"
              value={newClassName}
              onChange={(e) => onNewClassNameChange(e.target.value)}
            />
            <TextField
              size="small"
              placeholder="Año / Grado"
              value={newClassGrade}
              onChange={(e) => onNewClassGradeChange(e.target.value)}
              sx={{ width: 140 }}
            />
            <Button type="submit" variant="contained" color="secondary" startIcon={<AddRoundedIcon />}>
              Crear Aula
            </Button>
          </Box>
        ) : (
          <Button variant="contained" color="secondary" onClick={onLoginClick}>
            Inicia sesión para gestionar tus aulas
          </Button>
        )}
      </Box>

      {reports.length === 0 ? (
        <Alert severity="info" sx={{ borderRadius: 2.5 }}>
          Aún no has creado aulas. Crea tu primera aula arriba para generar un código{' '}
          <code>MAGIA-XXXX</code> y ver el rendimiento detallado de tus estudiantes.
        </Alert>
      ) : (
        activeClassroom && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Banner de Calendario Activo en esta Aula */}
            {activeCal && (
              <Alert
                severity="success"
                icon={<CalendarMonthRoundedIcon />}
                sx={{ borderRadius: 2.5 }}
              >
                <strong>Calendario Activo:</strong> {activeCal.name} ({activeCal.countryPreset}) ·{' '}
                <strong>{activeCal.effectiveWeeks} semanas</strong> · Ritmo:{' '}
                <strong>{activeCal.lessonsPerWeek} lecc./sem</strong> · Mínima aprobatoria:{' '}
                <strong>{activeCal.passingPercent}%</strong> ({activeCal.gradingScale}).
              </Alert>
            )}

            {/* Barra de filtros + Exportar CSV/PDF */}
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 1.5,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                <FormControl size="small" sx={{ minWidth: 240 }}>
                  <InputLabel>Aula Seleccionada</InputLabel>
                  <Select
                    value={activeClassroom.id}
                    label="Aula Seleccionada"
                    onChange={(e) => setSelectedClassroomId(e.target.value)}
                  >
                    {reports.map((r) => (
                      <MenuItem key={r.id} value={r.id}>
                        {r.name} ({r.code}) · {r.studentCount} alumnos
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <Chip
                  label={`Código: ${activeClassroom.code}`}
                  color="primary"
                  sx={{ fontWeight: 900, fontFamily: 'monospace' }}
                />

                <TextField
                  size="small"
                  placeholder="Buscar por nombre o cédula..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  InputProps={{
                    startAdornment: <SearchRoundedIcon fontSize="small" sx={{ mr: 0.75, opacity: 0.7 }} />,
                  }}
                  sx={{ minWidth: 230 }}
                />
              </Box>

              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Button
                  size="small"
                  variant="outlined"
                  color="primary"
                  startIcon={<DownloadRoundedIcon />}
                  onClick={() => downloadClassroomCsv(activeClassroom, filteredStudents)}
                >
                  Exportar Boletín CSV
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  color="success"
                  startIcon={<PictureAsPdfRoundedIcon />}
                  onClick={handleExportPdf}
                >
                  Exportar Acta PDF
                </Button>
              </Box>
            </Box>

            {/* Tabla Detallada por Cortes y Escala Legal */}
            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2.5 }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Cédula</TableCell>
                    <TableCell>Estudiante</TableCell>
                    <TableCell>Año / Sec.</TableCell>
                    <TableCell>Avance</TableCell>
                    {termCols.map((t) => (
                      <TableCell key={t.name} align="center">
                        {t.name}
                      </TableCell>
                    ))}
                    <TableCell align="center">Nota Final</TableCell>
                    <TableCell align="center">Ritmo</TableCell>
                    <TableCell align="right">Estado</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredStudents.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8 + termCols.length} align="center" sx={{ py: 4 }}>
                        <Typography variant="body2" color="text.secondary">
                          {activeClassroom.students.length === 0
                            ? `Comparte el código ${activeClassroom.code} con tus alumnos para que aparezcan aquí con su ficha y notas.`
                            : 'No hay coincidencias para tu búsqueda.'}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredStudents.map((st) => {
                      const legalFinal = st.finalLegalGrade;
                      const isLegalPassed = legalFinal ? legalFinal.passed : st.averageScore >= 70;
                      return (
                        <TableRow key={st.userId} hover>
                          <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                            {st.nationalId}
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" fontWeight={700}>
                              {st.fullName}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {st.age ? `${st.age} años · ` : ''}
                              {st.badges.length} 🏅 · {st.totalAttempts} int.
                            </Typography>
                          </TableCell>
                          <TableCell>
                            {st.schoolYear} {st.section && st.section !== '—' ? `(${st.section})` : ''}
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption" fontWeight={800} display="block">
                              L{st.currentLessonNumber}/{st.totalLessons} ({st.approvedLessons} aprob.)
                            </Typography>
                          </TableCell>
                          {termCols.map((t) => {
                            const tg = st.termGrades?.find((x) => x.termName === t.name);
                            return (
                              <TableCell key={t.name} align="center">
                                {tg ? (
                                  <Chip
                                    size="small"
                                    label={tg.legalGrade.formatted}
                                    color={tg.legalGrade.passed ? 'success' : 'warning'}
                                    variant="outlined"
                                    sx={{ height: 22, fontWeight: 700 }}
                                  />
                                ) : (
                                  '—'
                                )}
                              </TableCell>
                            );
                          })}
                          <TableCell align="center">
                            <Chip
                              size="small"
                              label={legalFinal ? legalFinal.formatted : `${st.averageScore}%`}
                              color={isLegalPassed ? 'success' : 'error'}
                              sx={{ fontWeight: 900 }}
                            />
                          </TableCell>
                          <TableCell align="center">{renderPacingChip(st.pacing)}</TableCell>
                          <TableCell align="right">
                            <Chip
                              size="small"
                              label={
                                legalFinal
                                  ? legalFinal.passed
                                    ? 'Aprobado'
                                    : 'Reprobado'
                                  : st.status
                              }
                              color={
                                isLegalPassed
                                  ? 'success'
                                  : st.status === 'Requiere Apoyo'
                                    ? 'warning'
                                    : 'error'
                              }
                              sx={{ fontWeight: 800 }}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )
      )}
    </Paper>
  );
};
