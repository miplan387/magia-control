import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import { academyApi } from '../lib/api';
import type { StudentProfileItem } from '../lib/api';

interface StudentProfileModalProps {
  open: boolean;
  onClose: () => void;
  existingProfile?: StudentProfileItem | null;
  defaultName?: string;
  requiredToProceed?: boolean;
  onSaved: (profile: StudentProfileItem) => void;
}

const SCHOOL_YEARS = [
  '4.º Grado Primaria',
  '5.º Grado Primaria',
  '6.º Grado Primaria',
  '1.er Año Secundaria',
  '2.º Año Secundaria',
  '3.er Año Secundaria',
  '4.º Año Bachillerato',
  '5.º Año Bachillerato',
  '6.º Año Técnico',
  'Universitario / Maker',
];

export const StudentProfileModal: React.FC<StudentProfileModalProps> = ({
  open,
  onClose,
  existingProfile,
  defaultName = '',
  requiredToProceed = false,
  onSaved,
}) => {
  const [fullName, setFullName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [age, setAge] = useState('14');
  const [schoolYear, setSchoolYear] = useState('3.er Año Secundaria');
  const [section, setSection] = useState('');
  const [institution, setInstitution] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [classroomCode, setClassroomCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setFullName(existingProfile?.fullName || defaultName || '');
    setNationalId(existingProfile?.nationalId || '');
    setAge(existingProfile?.age ? String(existingProfile.age) : '14');
    setSchoolYear(existingProfile?.schoolYear || '3.er Año Secundaria');
    setSection(existingProfile?.section || '');
    setInstitution(existingProfile?.institution || '');
    setGuardianName(existingProfile?.guardianName || '');
    setClassroomCode(existingProfile?.classroom?.code || '');
  }, [open, existingProfile, defaultName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedAge = Number(age);
    if (!Number.isInteger(parsedAge) || parsedAge < 5 || parsedAge > 99) {
      setError('Ingresa una edad válida entre 5 y 99 años.');
      return;
    }

    setSaving(true);
    try {
      const saved = await academyApi.saveStudentProfile({
        fullName: fullName.trim(),
        nationalId: nationalId.trim(),
        age: parsedAge,
        schoolYear,
        section: section.trim() || undefined,
        institution: institution.trim(),
        guardianName: guardianName.trim() || undefined,
        classroomCode: classroomCode.trim() || undefined,
      });
      onSaved(saved);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la ficha estudiantil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <Box component="form" onSubmit={handleSubmit}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.25, fontWeight: 900 }}>
          <BadgeRoundedIcon color="primary" />
          Ficha Académica del Estudiante · MagIA-Control
        </DialogTitle>

        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <Alert severity="info" sx={{ borderRadius: 2.5 }}>
            {requiredToProceed
              ? 'Completa tu ficha estudiantil una sola vez antes de comenzar la Lección 1. Tus datos son privados y solo los ves tú y el docente de tu aula.'
              : 'Mantén tus datos escolares actualizados para tus certificados, ranking e informes de aula.'}
          </Alert>

          {error && <Alert severity="error">{error}</Alert>}

          <TextField
            size="small"
            label="Nombre Completo del Estudiante"
            required
            fullWidth
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ej. Sofía Alejandra Pérez"
          />

          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={7}>
              <TextField
                size="small"
                label="Cédula de Identidad / Documento"
                required
                fullWidth
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value.toUpperCase())}
                placeholder="Ej. V-31.456.789"
              />
            </Grid>
            <Grid item xs={12} sm={5}>
              <TextField
                size="small"
                type="number"
                label="Edad"
                required
                fullWidth
                inputProps={{ min: 5, max: 99 }}
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </Grid>
          </Grid>

          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={8}>
              <TextField
                select
                size="small"
                label="Año / Grado Escolar"
                required
                fullWidth
                value={schoolYear}
                onChange={(e) => setSchoolYear(e.target.value)}
              >
                {SCHOOL_YEARS.map((y) => (
                  <MenuItem key={y} value={y}>
                    {y}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                size="small"
                label="Sección (opcional)"
                fullWidth
                value={section}
                onChange={(e) => setSection(e.target.value.toUpperCase())}
                placeholder="Ej. A"
              />
            </Grid>
          </Grid>

          <TextField
            size="small"
            label="Colegio / Institución Educativa"
            required
            fullWidth
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            placeholder="Ej. U.E. Colegio San José"
          />

          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={6}>
              <TextField
                size="small"
                label="Representante (opcional)"
                fullWidth
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder="Nombre del padre/madre"
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                size="small"
                label="Código de Aula (opcional)"
                fullWidth
                value={classroomCode}
                onChange={(e) => setClassroomCode(e.target.value.toUpperCase())}
                placeholder="Ej. MAGIA-A1B2"
                helperText="Si tu profesor te dio un código, ingrésalo aquí."
              />
            </Grid>
          </Grid>

          <Typography variant="caption" color="text.secondary">
            Protección de datos: tu Cédula de Identidad nunca se muestra en el Ranking público.
          </Typography>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={saving} color="inherit">
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="primary"
            disabled={saving}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <CheckCircleRoundedIcon />}
          >
            {saving ? 'Guardando Ficha...' : requiredToProceed ? 'Guardar e Iniciar Lección' : 'Guardar Ficha'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};
