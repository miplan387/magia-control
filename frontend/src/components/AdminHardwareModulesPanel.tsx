import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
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
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import {
  HARDWARE_MODULES,
  isSafePublicHttpsUrl,
  MODULE_CATEGORY_LABELS,
  MODULE_CATEGORY_ORDER,
  parseCustomHardwareModules,
  resolveModuleReferenceUrl,
} from '../lib/hardwareModules';
import type {
  CustomHardwareModuleInput,
  HardwareModuleCategory,
} from '../lib/hardwareModules';

interface AdminHardwareModulesPanelProps {
  rawJsonValue: string;
  saving: boolean;
  onSaveCustomModulesJson: (nextJson: string) => Promise<void>;
}

interface ModuleFormState {
  id: string;
  name: string;
  shortLabel: string;
  category: HardwareModuleCategory;
  voltageRange: string;
  interfaceType: string;
  description: string;
  pinsText: string;
  keySpecsText: string;
  advantagesText: string;
  disadvantagesText: string;
  esp32CompatibilityNote: string;
  wiringNotes: string;
  referenceUrl: string;
  datasheetUrl: string;
  unitCostUsd: string;
}

const EMPTY_FORM: ModuleFormState = {
  id: '',
  name: '',
  shortLabel: '',
  category: 'SENSORS',
  voltageRange: '3.3V – 5V DC',
  interfaceType: 'I2C',
  description: '',
  pinsText: 'VCC, GND, SDA, SCL',
  keySpecsText: '',
  advantagesText: '',
  disadvantagesText: '',
  esp32CompatibilityNote: 'Compatible con ESP32/ESP8266 a 3.3V.',
  wiringNotes: '',
  referenceUrl: '',
  datasheetUrl: '',
  unitCostUsd: '2.50',
};

const INTERFACE_PRESETS = [
  'I2C',
  'SPI',
  'UART',
  'PWM',
  'Digital',
  'Analógico',
  '1-Wire',
  'I2S',
  'Energía DC-DC',
];

export const AdminHardwareModulesPanel: React.FC<AdminHardwareModulesPanelProps> = ({
  rawJsonValue,
  saving,
  onSaveCustomModulesJson,
}) => {
  const customModules = useMemo(() => parseCustomHardwareModules(rawJsonValue), [rawJsonValue]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [form, setForm] = useState<ModuleFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const openCreate = () => {
    setEditingIndex(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (index: number) => {
    const mod = customModules[index];
    if (!mod) return;
    setEditingIndex(index);
    setForm({
      id: mod.id,
      name: mod.name,
      shortLabel: mod.shortLabel,
      category: mod.category,
      voltageRange: mod.voltageRange,
      interfaceType: mod.interfaceType,
      description: mod.description,
      pinsText: mod.pins.map((p) => p.label).join(', '),
      keySpecsText: mod.keySpecs.join('\n'),
      advantagesText: mod.advantages.join('\n'),
      disadvantagesText: mod.disadvantages.join('\n'),
      esp32CompatibilityNote: mod.esp32CompatibilityNote,
      wiringNotes: mod.wiringNotes || '',
      referenceUrl: mod.referenceUrl || '',
      datasheetUrl: mod.datasheetUrl || '',
      unitCostUsd: String(mod.unitCostUsd ?? 2.5),
    });
    setFormError(null);
    setDialogOpen(true);
  };

  const serializeToInputs = (list: typeof customModules): CustomHardwareModuleInput[] =>
    list.map((m) => ({
      id: m.id,
      name: m.name,
      shortLabel: m.shortLabel,
      category: m.category,
      voltageRange: m.voltageRange,
      interfaceType: m.interfaceType,
      description: m.description,
      pins: m.pins.map((p) => p.label),
      keySpecs: m.keySpecs,
      advantages: m.advantages,
      disadvantages: m.disadvantages,
      esp32CompatibilityNote: m.esp32CompatibilityNote,
      wiringNotes: m.wiringNotes,
      ...(m.referenceUrl ? { referenceUrl: m.referenceUrl } : {}),
      ...(m.datasheetUrl ? { datasheetUrl: m.datasheetUrl } : {}),
      unitCostUsd: m.unitCostUsd,
    }));

  const handleSubmit = async () => {
    const cleanName = form.name.trim();
    if (!cleanName) {
      setFormError('El nombre del módulo es obligatorio.');
      return;
    }
    const pins = form.pinsText
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (pins.length === 0) {
      setFormError('Ingresa al menos un pin separado por coma (ej. VCC, GND, SIG).');
      return;
    }

    const cleanRefUrl = form.referenceUrl.trim();
    if (cleanRefUrl && !isSafePublicHttpsUrl(cleanRefUrl)) {
      setFormError(
        'La URL de Wiki / Ficha Real debe iniciar con https:// y apuntar a un dominio público válido.',
      );
      return;
    }

    const cleanDsUrl = form.datasheetUrl.trim();
    if (cleanDsUrl && !isSafePublicHttpsUrl(cleanDsUrl)) {
      setFormError(
        'La URL de Datasheet debe iniciar con https:// y apuntar a un dominio público válido.',
      );
      return;
    }

    const toLines = (txt: string) =>
      txt
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

    const newItem: CustomHardwareModuleInput = {
      id:
        form.id.trim() ||
        `custom_${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 32)}_${Date.now().toString(36)}`,
      name: cleanName,
      shortLabel: form.shortLabel.trim() || cleanName.slice(0, 26),
      category: form.category,
      voltageRange: form.voltageRange.trim() || '3.3V – 5V DC',
      interfaceType: form.interfaceType.trim() || 'Digital',
      description: form.description.trim() || `${cleanName} (${form.interfaceType})`,
      pins,
      keySpecs: toLines(form.keySpecsText),
      advantages: toLines(form.advantagesText),
      disadvantages: toLines(form.disadvantagesText),
      esp32CompatibilityNote: form.esp32CompatibilityNote.trim(),
      wiringNotes: form.wiringNotes.trim(),
      ...(cleanRefUrl ? { referenceUrl: cleanRefUrl } : {}),
      ...(cleanDsUrl ? { datasheetUrl: cleanDsUrl } : {}),
      unitCostUsd: Number.isFinite(Number(form.unitCostUsd)) ? Number(form.unitCostUsd) : 2.5,
    };

    const current = serializeToInputs(customModules);
    if (editingIndex !== null && editingIndex >= 0 && editingIndex < current.length) {
      current[editingIndex] = newItem;
    } else {
      current.push(newItem);
    }

    await onSaveCustomModulesJson(JSON.stringify(current));
    setDialogOpen(false);
  };

  const handleDelete = async (index: number) => {
    const current = serializeToInputs(customModules);
    current.splice(index, 1);
    await onSaveCustomModulesJson(JSON.stringify(current));
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1.5,
        }}
      >
        <Box>
          <Typography variant="subtitle1" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MemoryRoundedIcon color="primary" />
            Gestor de Módulos Comerciales del IDE (<code>ide.customHardwareModules</code>)
          </Typography>
          <Typography variant="caption" color="text.secondary">
            El catálogo base incluye <strong>{HARDWARE_MODULES.length} módulos técnicos</strong> en 8 categorías.
            Aquí puedes añadir módulos comerciales adicionales que aparecerán al instante en Bloques y Esquemáticos.
          </Typography>
        </Box>

        <Button
          variant="contained"
          color="primary"
          startIcon={<AddRoundedIcon />}
          onClick={openCreate}
          disabled={saving}
          sx={{ fontWeight: 700 }}
        >
          Nuevo Módulo Comercial
        </Button>
      </Box>

      <Alert severity="info" sx={{ borderRadius: 2.5 }}>
        Todos los campos se sanitizan automáticamente en servidor (anti-XSS) y se guardan en <code>SystemSetting</code> bajo <code>ide.customHardwareModules</code> sin modificar la estructura de la base de datos.
      </Alert>

      {customModules.length === 0 ? (
        <Paper
          variant="outlined"
          sx={{
            p: 3,
            textAlign: 'center',
            borderRadius: 2.5,
            borderStyle: 'dashed',
          }}
        >
          <Typography variant="body2" fontWeight={700} gutterBottom>
            Aún no hay módulos personalizados creados por el administrador
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Haz clic en "Nuevo Módulo Comercial" para agregar sensores, drivers, pantallas o fuentes específicas de tu laboratorio o colegio.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2.5 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Módulo</TableCell>
                <TableCell>Categoría</TableCell>
                <TableCell>Voltaje / Interfaz</TableCell>
                <TableCell>Pines</TableCell>
                <TableCell align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {customModules.map((mod, idx) => (
                <TableRow key={mod.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight={700}>
                      {mod.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {mod.keySpecs.length} specs · {mod.advantages.length} ventajas · {mod.disadvantages.length} precauciones
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip size="small" label={MODULE_CATEGORY_LABELS[mod.category]} variant="outlined" />
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" fontWeight={700} sx={{ display: 'block' }}>
                      {mod.voltageRange}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {mod.interfaceType}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption">
                      {mod.pins.map((p) => p.label).join(', ')}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <IconButton
                      size="small"
                      color="info"
                      component="a"
                      href={resolveModuleReferenceUrl(mod)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Probar redirección a Wiki / Ficha Real"
                    >
                      <OpenInNewRoundedIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" color="primary" onClick={() => openEdit(idx)} disabled={saving}>
                      <EditRoundedIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" color="error" onClick={() => handleDelete(idx)} disabled={saving}>
                      <DeleteOutlineRoundedIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Modal de creación / edición guiada */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle fontWeight={800}>
          {editingIndex !== null ? 'Editar Módulo Comercial' : 'Nuevo Módulo Comercial para el IDE'}
        </DialogTitle>
        <DialogContent sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {formError && <Alert severity="error">{formError}</Alert>}

          <Grid container spacing={2}>
            <Grid item xs={12} sm={7}>
              <TextField
                fullWidth
                size="small"
                label="Nombre completo del módulo *"
                placeholder="Ej. Sensor de Presión HX711 + Celda de Carga 5kg"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12} sm={5}>
              <FormControl fullWidth size="small">
                <InputLabel>Categoría (8 Familias)</InputLabel>
                <Select
                  label="Categoría (8 Familias)"
                  value={form.category}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      category: e.target.value as HardwareModuleCategory,
                    }))
                  }
                >
                  {MODULE_CATEGORY_ORDER.map((cat) => (
                    <MenuItem key={cat} value={cat}>
                      {MODULE_CATEGORY_LABELS[cat]}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                size="small"
                label="Etiqueta corta (Esquemático)"
                placeholder="Ej. HX711 5kg"
                value={form.shortLabel}
                onChange={(e) => setForm((prev) => ({ ...prev, shortLabel: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                size="small"
                label="Rango de Voltaje"
                placeholder="Ej. 3.3V – 5V DC"
                value={form.voltageRange}
                onChange={(e) => setForm((prev) => ({ ...prev, voltageRange: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth size="small">
                <InputLabel>Interfaz / Protocolo</InputLabel>
                <Select
                  label="Interfaz / Protocolo"
                  value={INTERFACE_PRESETS.includes(form.interfaceType) ? form.interfaceType : 'Digital'}
                  onChange={(e) => setForm((prev) => ({ ...prev, interfaceType: e.target.value }))}
                >
                  {INTERFACE_PRESETS.map((iface) => (
                    <MenuItem key={iface} value={iface}>
                      {iface}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={12} sm={8}>
              <TextField
                fullWidth
                size="small"
                label="Pines del módulo (separados por coma) *"
                placeholder="VCC, GND, DT, SCK"
                value={form.pinsText}
                onChange={(e) => setForm((prev) => ({ ...prev, pinsText: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Costo BOM estimado (USD)"
                value={form.unitCostUsd}
                onChange={(e) => setForm((prev) => ({ ...prev, unitCostUsd: e.target.value }))}
              />
            </Grid>

            <Grid item xs={12}>
              <TextField
                fullWidth
                size="small"
                label="Descripción breve"
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              />
            </Grid>

            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                minRows={2}
                size="small"
                label="Especificaciones Técnicas Clave (una por línea)"
                placeholder="Resolución 24 bits&#10;Consumo 1.5 mA"
                value={form.keySpecsText}
                onChange={(e) => setForm((prev) => ({ ...prev, keySpecsText: e.target.value }))}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                multiline
                minRows={3}
                size="small"
                label="✅ Ventajas Técnicas (una por línea)"
                value={form.advantagesText}
                onChange={(e) => setForm((prev) => ({ ...prev, advantagesText: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                multiline
                minRows={3}
                size="small"
                label="⚠️ Desventajas / Precauciones (una por línea)"
                value={form.disadvantagesText}
                onChange={(e) => setForm((prev) => ({ ...prev, disadvantagesText: e.target.value }))}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Nota de Compatibilidad ESP32 / ESP8266 (3.3V)"
                value={form.esp32CompatibilityNote}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, esp32CompatibilityNote: e.target.value }))
                }
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Notas adicionales de cableado"
                value={form.wiringNotes}
                onChange={(e) => setForm((prev) => ({ ...prev, wiringNotes: e.target.value }))}
              />
            </Grid>

            <Grid item xs={12} sm={7}>
              <TextField
                fullWidth
                size="small"
                label="URL de Wiki / Ficha Real / Datasheet (https://...)"
                placeholder="https://www.waveshare.com/wiki/... o https://wiki.seeedstudio.com/..."
                helperText="Enlace HTTPS seguro para el botón 'Ver Imagen Real, Wiki y Datasheet'. Si se deja vacío buscará automáticamente en Waveshare Wiki."
                value={form.referenceUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, referenceUrl: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12} sm={5}>
              <TextField
                fullWidth
                size="small"
                label="URL Directa de Datasheet (opcional, https://...)"
                placeholder="https://www.alldatasheet.com/..."
                value={form.datasheetUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, datasheetUrl: e.target.value }))}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button onClick={() => setDialogOpen(false)} color="inherit">
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<SaveRoundedIcon />}
            disabled={saving}
            onClick={handleSubmit}
          >
            {saving ? 'Guardando...' : 'Guardar en Catálogo IDE'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
