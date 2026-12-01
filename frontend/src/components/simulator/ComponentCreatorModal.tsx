import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded';
import {
  buildCustomElectronicComponent,
  importExternalComponentLibrary,
  importMultipleExternalFiles,
  mergeImportedComponents,
} from '../../lib/customComponentLibrary';
import type { CustomComponentPinDraft } from '../../lib/customComponentLibrary';
import { resolveFootprintForDef } from '../../lib/pcb/pcbFootprints';
import type {
  ComponentCategory,
  ComponentPinElectricalType,
  ElectronicComponentDef,
} from '../../lib/electronicComponentsCatalog';

export interface ComponentCreatorModalProps {
  open: boolean;
  initialTab?: 'create' | 'import' | 'manage';
  userComponents: ElectronicComponentDef[];
  onClose: () => void;
  onChangeUserComponents: (nextList: ElectronicComponentDef[], feedback: string) => void;
}

const CATEGORY_OPTIONS: Array<{ value: ComponentCategory; label: string }> = [
  { value: 'MCU', label: 'Microcontrolador / Módulo MCU' },
  { value: 'DIGITAL_IC', label: 'Circuito Integrado Digital / Mixto' },
  { value: 'SENSORS', label: 'Sensor / Módulo I2C-SPI' },
  { value: 'DISPLAYS', label: 'Display / LED' },
  { value: 'MOTORS', label: 'Motor / Driver / Actuador' },
  { value: 'POWER', label: 'Alimentación / Regulador' },
  { value: 'SEMICONDUCTORS', label: 'Semiconductor' },
  { value: 'PASSIVES', label: 'Pasivo' },
  { value: 'SWITCHES', label: 'Interruptor / Conector' },
];

const ELECTRICAL_TYPE_OPTIONS: Array<{ value: ComponentPinElectricalType; label: string }> = [
  { value: 'bidirectional', label: 'Bidireccional (I/O)' },
  { value: 'input', label: 'Entrada (Input)' },
  { value: 'output', label: 'Salida (Output)' },
  { value: 'power_in', label: 'Alimentación In (VCC/GND)' },
  { value: 'power_out', label: 'Alimentación Out (3V3/5V)' },
  { value: 'passive', label: 'Pasivo' },
];

function createDefaultPins(count: number): CustomComponentPinDraft[] {
  const presets = ['VCC', 'GND', 'SDA', 'SCL', 'IN1', 'OUT1', 'CS', 'CLK'];
  return Array.from({ length: count }, (_, idx) => {
    const lbl = presets[idx] || `P${idx + 1}`;
    return {
      id: lbl,
      label: lbl,
      electricalType:
        lbl === 'VCC' || lbl === 'GND'
          ? 'power_in'
          : lbl.startsWith('IN')
            ? 'input'
            : lbl.startsWith('OUT')
              ? 'output'
              : 'bidirectional',
    };
  });
}

export const ComponentCreatorModal: React.FC<ComponentCreatorModalProps> = ({
  open,
  initialTab = 'create',
  userComponents,
  onClose,
  onChangeUserComponents,
}) => {
  const [tab, setTab] = useState<'create' | 'import' | 'manage'>(initialTab);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);

  // Estado del Editor Visual
  const [name, setName] = useState('Módulo Sensor BME280');
  const [refPrefix, setRefPrefix] = useState('U');
  const [category, setCategory] = useState<ComponentCategory>('SENSORS');
  const [libraryName, setLibraryName] = useState('Mis Componentes');
  const [description, setDescription] = useState('Sensor ambiental I2C de temperatura, humedad y presión.');
  const [accentColor, setAccentColor] = useState('#00F5D4');
  const [layout, setLayout] = useState<'dil' | 'single_row' | 'quad'>('dil');
  const [width, setWidth] = useState(150);
  const [height, setHeight] = useState(100);
  const [pitchMm, setPitchMm] = useState(2.54);
  const [rowSpacingMm, setRowSpacingMm] = useState(10.16);
  const [bodyWidthMm, setBodyWidthMm] = useState(14.0);
  const [bodyHeightMm, setBodyHeightMm] = useState(16.0);
  const [pins, setPins] = useState<CustomComponentPinDraft[]>(() => createDefaultPins(6));

  // Estado del Importador Externo
  const [importText, setImportText] = useState('');
  const [importFilename, setImportFilename] = useState('');
  const [importPreview, setImportPreview] = useState<ElectronicComponentDef[]>([]);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setErrorMsg(null);
    setInfoMsg(null);
  }, [open, initialTab]);

  // Vista previa en vivo del componente y su huella PCB
  const previewComp = useMemo(
    () =>
      buildCustomElectronicComponent({
        id: editingId,
        name: name || 'Componente',
        refPrefix,
        category,
        libraryName,
        description,
        symbolType: 'ic_dip',
        accentColor,
        width,
        height,
        layout,
        pins,
        pitchMm,
        rowSpacingMm,
        bodyWidthMm,
        bodyHeightMm,
      }),
    [
      editingId,
      name,
      refPrefix,
      category,
      libraryName,
      description,
      accentColor,
      width,
      height,
      layout,
      pins,
      pitchMm,
      rowSpacingMm,
      bodyWidthMm,
      bodyHeightMm,
    ],
  );

  const previewFootprint = useMemo(() => resolveFootprintForDef(previewComp), [previewComp]);

  const handlePinCountChange = (nextCount: number) => {
    const clamped = Math.max(2, Math.min(40, nextCount));
    setPins((prev) => {
      if (clamped === prev.length) return prev;
      if (clamped < prev.length) return prev.slice(0, clamped);
      const added: CustomComponentPinDraft[] = [];
      for (let i = prev.length; i < clamped; i++) {
        added.push({ id: `P${i + 1}`, label: `P${i + 1}`, electricalType: 'bidirectional' });
      }
      return [...prev, ...added];
    });
  };

  const handleSaveComponent = () => {
    setErrorMsg(null);
    if (!name.trim()) {
      setErrorMsg('El nombre del componente es obligatorio.');
      return;
    }
    const built = buildCustomElectronicComponent({
      id: editingId,
      name,
      refPrefix,
      category,
      libraryName,
      description,
      symbolType: 'ic_dip',
      accentColor,
      width,
      height,
      layout,
      pins,
      pitchMm,
      rowSpacingMm,
      bodyWidthMm,
      bodyHeightMm,
    });
    const nextList = editingId
      ? userComponents.map((c) => (c.id === editingId ? built : c))
      : [...userComponents, built];

    onChangeUserComponents(
      nextList,
      editingId
        ? `Componente "${built.name}" actualizado en tu librería.`
        : `Componente "${built.name}" creado y añadido al catálogo.`,
    );
    setEditingId(undefined);
    setInfoMsg(`✅ "${built.name}" guardado con ${built.pins.length} pines y huella ${previewFootprint.packageName}.`);
  };

  const handleLoadForEdit = (comp: ElectronicComponentDef) => {
    setEditingId(comp.id);
    setName(comp.name);
    setRefPrefix(comp.refPrefix || 'U');
    setCategory(comp.category);
    setLibraryName(comp.libraryName || 'Mis Componentes');
    setDescription(comp.description || '');
    setAccentColor(comp.accentColor || '#00F5D4');
    setLayout(comp.pcbFootprint?.layout || 'dil');
    setWidth(comp.width || 150);
    setHeight(comp.height || 100);
    setPitchMm(comp.pcbFootprint?.pitchMm || 2.54);
    setRowSpacingMm(comp.pcbFootprint?.rowSpacingMm || 7.62);
    setBodyWidthMm(comp.pcbFootprint?.bodyWidthMm || 12);
    setBodyHeightMm(comp.pcbFootprint?.bodyHeightMm || 16);
    setPins(
      comp.pins.map((p) => ({
        id: p.id,
        label: p.label,
        electricalType: p.electricalType || 'bidirectional',
      })),
    );
    setTab('create');
    setErrorMsg(null);
    setInfoMsg(`Editando "${comp.name}".`);
  };

  const handleAnalyzeImport = (text: string, fname = importFilename) => {
    setImportText(text);
    setErrorMsg(null);
    setInfoMsg(null);
    setImportWarnings([]);
    if (!text.trim()) {
      setImportPreview([]);
      return;
    }
    const res = importExternalComponentLibrary(text, fname);
    setImportWarnings(res.warnings || []);
    if (!res.ok) {
      setImportPreview([]);
      setErrorMsg(res.error || 'Archivo inválido.');
      return;
    }
    setImportPreview(res.components);
    setInfoMsg(
      `✅ Formato ${res.format.toUpperCase()} detectado: ${res.components.length} componente(s) listo(s) para importar.`,
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setImportWarnings([]);

    if (fileList.length === 1) {
      const file = fileList[0];
      if (file.size > 512 * 1024) {
        setErrorMsg('El archivo supera el límite máximo de 512 KB.');
        return;
      }
      setImportFilename(file.name);
      const content = await file.text();
      handleAnalyzeImport(content, file.name);
      return;
    }

    // Selección múltiple o carpeta .pretty
    const loaded: Array<{ name: string; content: string }> = [];
    for (const f of fileList.slice(0, 60)) {
      if (f.size <= 512 * 1024) {
        loaded.push({ name: f.name, content: await f.text() });
      }
    }
    setImportFilename(`${loaded.length} archivo(s) seleccionados`);
    const batch = importMultipleExternalFiles(loaded);
    setImportWarnings(batch.warnings || []);
    if (!batch.ok) {
      setImportPreview([]);
      setErrorMsg(batch.error || 'No se pudieron importar los archivos seleccionados.');
      return;
    }
    setImportPreview(batch.components);
    setInfoMsg(
      `✅ Lote analizado: ${batch.components.length} componente(s) listos para incorporar al catálogo.`,
    );
  };

  const handleConfirmImport = () => {
    if (importPreview.length === 0) {
      setErrorMsg('Primero selecciona o pega una librería válida para previsualizarla.');
      return;
    }
    const merged = mergeImportedComponents(userComponents, importPreview);
    onChangeUserComponents(
      merged,
      `📦 ${importPreview.length} componente(s) importado(s) a tu catálogo local.`,
    );
    setImportText('');
    setImportPreview([]);
    setTab('manage');
  };

  const handleExportUserJson = () => {
    const blob = new Blob([JSON.stringify(userComponents, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'magia-mis-componentes.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Cálculo de vista previa SVG de la huella PCB
  const fpViewBox = useMemo(() => {
    const padXs = previewFootprint.pads.map((p) => p.relXMm);
    const padYs = previewFootprint.pads.map((p) => p.relYMm);
    const halfW = Math.max(previewFootprint.bodyWidthMm / 2, ...padXs.map(Math.abs), 6) + 4;
    const halfH = Math.max(previewFootprint.bodyHeightMm / 2, ...padYs.map(Math.abs), 6) + 4;
    return { halfW, halfH };
  }, [previewFootprint]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ExtensionRoundedIcon color="primary" />
          <Box>
            <Typography variant="h6" fontWeight={900}>
              Creador de Componentes e Importador de Librerías
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Crea símbolos + huellas PCB propias o importa paquetes .json, .kicad_sym y .kicad_mod sin alterar las librerías base.
            </Typography>
          </Box>
        </Box>
        <IconButton size="small" onClick={onClose}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>

      <Divider />

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ px: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Tab value="create" label={editingId ? 'Editar Componente' : 'Crear Componente'} />
        <Tab value="import" label="Importar Librería Externa" />
        <Tab value="manage" label={`Mis Componentes (${userComponents.length})`} />
      </Tabs>

      <DialogContent sx={{ pt: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {errorMsg && (
          <Alert severity="error" onClose={() => setErrorMsg(null)}>
            {errorMsg}
          </Alert>
        )}
        {infoMsg && (
          <Alert severity="success" onClose={() => setInfoMsg(null)}>
            {infoMsg}
          </Alert>
        )}

        {tab === 'create' && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.35fr 1fr' }, gap: 2.5 }}>
            {/* Columna Izquierda: Formulario de propiedades, pines y huella */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
              <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
                <TextField
                  size="small"
                  label="Nombre del componente"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  sx={{ flex: 1, minWidth: 200 }}
                  required
                />
                <TextField
                  size="small"
                  label="Prefijo Ref."
                  value={refPrefix}
                  onChange={(e) => setRefPrefix(e.target.value.toUpperCase())}
                  sx={{ width: 105 }}
                  placeholder="U / IC / MOD"
                />
                <TextField
                  size="small"
                  label="Color"
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  sx={{ width: 72 }}
                />
              </Box>

              <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
                <FormControl size="small" sx={{ flex: 1, minWidth: 180 }}>
                  <InputLabel>Categoría</InputLabel>
                  <Select
                    label="Categoría"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ComponentCategory)}
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <MenuItem key={c.value} value={c.value}>
                        {c.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  size="small"
                  label="Nombre de librería"
                  value={libraryName}
                  onChange={(e) => setLibraryName(e.target.value)}
                  sx={{ flex: 1, minWidth: 160 }}
                />
              </Box>

              <TextField
                size="small"
                label="Descripción"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                fullWidth
              />

              <Divider />

              <Typography variant="subtitle2" fontWeight={800} color="primary">
                Geometría de Símbolo y Huella PCB
              </Typography>
              <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
                <FormControl size="small" sx={{ minWidth: 165 }}>
                  <InputLabel>Distribución Pines</InputLabel>
                  <Select
                    label="Distribución Pines"
                    value={layout}
                    onChange={(e) => setLayout(e.target.value as 'dil' | 'single_row' | 'quad')}
                  >
                    <MenuItem value="dil">DIL (2 lados)</MenuItem>
                    <MenuItem value="single_row">1 fila (Header)</MenuItem>
                    <MenuItem value="quad">4 lados (QFP/DIP)</MenuItem>
                  </Select>
                </FormControl>
                <TextField
                  size="small"
                  label="N° Pines"
                  type="number"
                  value={pins.length}
                  onChange={(e) => handlePinCountChange(Number(e.target.value))}
                  sx={{ width: 95 }}
                  inputProps={{ min: 2, max: 40 }}
                />
                <FormControl size="small" sx={{ width: 120 }}>
                  <InputLabel>Paso PCB</InputLabel>
                  <Select
                    label="Paso PCB"
                    value={pitchMm}
                    onChange={(e) => setPitchMm(Number(e.target.value))}
                  >
                    <MenuItem value={1.27}>1.27 mm</MenuItem>
                    <MenuItem value={2.54}>2.54 mm</MenuItem>
                    <MenuItem value={5.08}>5.08 mm</MenuItem>
                  </Select>
                </FormControl>
                <TextField
                  size="small"
                  label="Sep. filas (mm)"
                  type="number"
                  value={rowSpacingMm}
                  onChange={(e) => setRowSpacingMm(Number(e.target.value))}
                  sx={{ width: 120 }}
                  inputProps={{ step: 2.54, min: 2.54, max: 50 }}
                />
                <TextField
                  size="small"
                  label="Cuerpo An (mm)"
                  type="number"
                  value={bodyWidthMm}
                  onChange={(e) => setBodyWidthMm(Number(e.target.value))}
                  sx={{ width: 115 }}
                />
                <TextField
                  size="small"
                  label="Cuerpo Al (mm)"
                  type="number"
                  value={bodyHeightMm}
                  onChange={(e) => setBodyHeightMm(Number(e.target.value))}
                  sx={{ width: 115 }}
                />
              </Box>

              <Divider />

              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="subtitle2" fontWeight={800}>
                  Tabla de Pines ({pins.length})
                </Typography>
                <Button
                  size="small"
                  startIcon={<AddRoundedIcon />}
                  onClick={() => handlePinCountChange(pins.length + 1)}
                >
                  Añadir Pin
                </Button>
              </Box>

              <Box sx={{ maxHeight: 210, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1, pr: 0.5 }}>
                {pins.map((pin, idx) => (
                  <Box key={idx} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                    <Chip size="small" label={`#${idx + 1}`} sx={{ width: 42, fontWeight: 800 }} />
                    <TextField
                      size="small"
                      label="Nombre Pin"
                      value={pin.label}
                      onChange={(e) =>
                        setPins((prev) =>
                          prev.map((p, i) =>
                            i === idx ? { ...p, id: e.target.value, label: e.target.value } : p,
                          ),
                        )
                      }
                      sx={{ flex: 1 }}
                    />
                    <FormControl size="small" sx={{ minWidth: 180 }}>
                      <InputLabel>Tipo Eléctrico</InputLabel>
                      <Select
                        label="Tipo Eléctrico"
                        value={pin.electricalType}
                        onChange={(e) =>
                          setPins((prev) =>
                            prev.map((p, i) =>
                              i === idx
                                ? { ...p, electricalType: e.target.value as ComponentPinElectricalType }
                                : p,
                            ),
                          )
                        }
                      >
                        {ELECTRICAL_TYPE_OPTIONS.map((opt) => (
                          <MenuItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Box>
                ))}
              </Box>
            </Box>

            {/* Columna Derecha: Vista previa en vivo de Símbolo y Huella PCB */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, backgroundColor: '#07131A' }}>
                <Typography variant="caption" fontWeight={900} color="primary" display="block" sx={{ mb: 1 }}>
                  VISTA PREVIA EN VIVO · SÍMBOLO ({previewComp.refPrefix}1)
                </Typography>
                <svg
                  width="100%"
                  height="185"
                  viewBox={`-30 -20 ${previewComp.width + 60} ${previewComp.height + 40}`}
                >
                  <rect
                    x={0}
                    y={0}
                    width={previewComp.width}
                    height={previewComp.height}
                    rx={8}
                    fill="#0E222E"
                    stroke={previewComp.accentColor}
                    strokeWidth={2.5}
                  />
                  <text
                    x={previewComp.width / 2}
                    y={previewComp.height / 2 - 4}
                    fill="#F8FAFC"
                    fontSize={12}
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {previewComp.shortLabel}
                  </text>
                  <text
                    x={previewComp.width / 2}
                    y={previewComp.height / 2 + 12}
                    fill="#94A3B8"
                    fontSize={9}
                    textAnchor="middle"
                  >
                    {previewComp.refPrefix}1 · {previewComp.pins.length}P
                  </text>
                  {previewComp.pins.map((p, idx) => {
                    const sameSide = previewComp.pins.filter((x) => x.side === p.side);
                    const sIdx = sameSide.findIndex((x) => x.id === p.id);
                    const stepY = previewComp.height / (sameSide.length + 1);
                    const stepX = previewComp.width / (sameSide.length + 1);
                    const px = p.side === 'left' ? 0 : p.side === 'right' ? previewComp.width : stepX * (sIdx + 1);
                    const py = p.side === 'top' ? 0 : p.side === 'bottom' ? previewComp.height : stepY * (sIdx + 1);
                    const lx = p.side === 'left' ? -14 : p.side === 'right' ? previewComp.width + 14 : px;
                    const ly = p.side === 'top' ? -14 : p.side === 'bottom' ? previewComp.height + 14 : py;
                    return (
                      <g key={p.id || idx}>
                        <line x1={px} y1={py} x2={lx} y2={ly} stroke="#FACC15" strokeWidth={2} />
                        <circle cx={lx} cy={ly} r={3.2} fill="#00F5D4" />
                        <text
                          x={p.side === 'left' ? px + 5 : p.side === 'right' ? px - 5 : px}
                          y={p.side === 'top' ? py + 11 : p.side === 'bottom' ? py - 5 : py + 3}
                          fill="#E2E8F0"
                          fontSize={8.5}
                          textAnchor={p.side === 'left' ? 'start' : p.side === 'right' ? 'end' : 'middle'}
                        >
                          {p.label.slice(0, 8)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </Paper>

              <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, backgroundColor: '#05221B' }}>
                <Typography variant="caption" fontWeight={900} sx={{ color: '#4ADE80', mb: 1 }} display="block">
                  VISTA PREVIA EN VIVO · HUELLA PCB ({previewFootprint.packageName})
                </Typography>
                <svg
                  width="100%"
                  height="185"
                  viewBox={`${-fpViewBox.halfW} ${-fpViewBox.halfH} ${fpViewBox.halfW * 2} ${fpViewBox.halfH * 2}`}
                >
                  <rect
                    x={-previewFootprint.bodyWidthMm / 2}
                    y={-previewFootprint.bodyHeightMm / 2}
                    width={previewFootprint.bodyWidthMm}
                    height={previewFootprint.bodyHeightMm}
                    fill="rgba(15, 23, 42, 0.55)"
                    stroke="#F8FAFC"
                    strokeWidth={0.22}
                  />
                  {previewFootprint.pads.map((pad) => (
                    <g key={pad.pinId}>
                      {pad.shape === 'rect' ? (
                        <rect
                          x={pad.relXMm - pad.padWidthMm / 2}
                          y={pad.relYMm - pad.padHeightMm / 2}
                          width={pad.padWidthMm}
                          height={pad.padHeightMm}
                          fill="#EAB308"
                        />
                      ) : (
                        <circle
                          cx={pad.relXMm}
                          cy={pad.relYMm}
                          r={pad.padWidthMm / 2}
                          fill="#EAB308"
                        />
                      )}
                      {pad.drillMm > 0 && (
                        <circle cx={pad.relXMm} cy={pad.relYMm} r={pad.drillMm / 2} fill="#05130F" />
                      )}
                    </g>
                  ))}
                </svg>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                  {previewFootprint.description}
                </Typography>
              </Paper>
            </Box>
          </Box>
        )}

        {tab === 'import' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Alert severity="info">
              Formatos abiertos soportados: <strong>MagIA-Control (.json)</strong>, símbolos KiCad modernos (
              <strong>.kicad_sym</strong>) y huellas KiCad (<strong>.kicad_mod</strong> o carpetas <strong>.pretty</strong>).
              Los formatos heredados KiCad 4/5 (<code>.lib</code>, <code>.dcm</code>, <code>.mod</code>) se detectan con aviso. Las librerías base nunca se sobrescriben.
            </Alert>
            <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'center', flexWrap: 'wrap' }}>
              <Button variant="contained" component="label" startIcon={<UploadFileRoundedIcon />}>
                Seleccionar Archivo(s) (.json / .kicad_sym / .kicad_mod)
                <input
                  type="file"
                  hidden
                  multiple
                  accept=".json,.kicad_sym,.kicad_mod,.lib,.dcm,.mod,.txt"
                  onChange={(e) => {
                    void handleFileUpload(e);
                  }}
                />
              </Button>
              <Button variant="outlined" color="secondary" component="label" startIcon={<UploadFileRoundedIcon />}>
                Importar Carpeta .pretty
                <input
                  type="file"
                  hidden
                  multiple
                  {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
                  onChange={(e) => {
                    void handleFileUpload(e);
                  }}
                />
              </Button>
              {importFilename && <Chip size="small" label={importFilename} color="primary" />}
            </Box>
            {importWarnings.length > 0 && (
              <Alert severity="warning">
                {importWarnings.slice(0, 4).map((w, i) => (
                  <Typography key={i} variant="caption" display="block">
                    • {w}
                  </Typography>
                ))}
              </Alert>
            )}
            <TextField
              label="O pega aquí el contenido JSON / .kicad_sym / .kicad_mod"
              multiline
              minRows={7}
              maxRows={12}
              fullWidth
              value={importText}
              onChange={(e) => handleAnalyzeImport(e.target.value)}
              placeholder='[{"name": "Sensor MQ-2", "category": "SENSORS", "pins": [{"id": "VCC", "label": "VCC", "side": "left", "type": "power"}]}]'
            />
            {importPreview.length > 0 && (
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
                  Vista previa de componentes detectados ({importPreview.length}):
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {importPreview.map((c) => (
                    <Chip
                      key={c.id}
                      size="small"
                      color="success"
                      variant="outlined"
                      label={`${c.name} · ${c.pins.length} pines · ${c.pcbFootprint?.pitchMm ?? 2.54} mm`}
                    />
                  ))}
                </Box>
              </Paper>
            )}
          </Box>
        )}

        {tab === 'manage' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" fontWeight={800}>
                Librería Personal del Usuario ({userComponents.length})
              </Typography>
              <Button
                size="small"
                variant="outlined"
                startIcon={<DownloadRoundedIcon />}
                disabled={userComponents.length === 0}
                onClick={handleExportUserJson}
              >
                Exportar JSON
              </Button>
            </Box>
            {userComponents.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Aún no has creado ni importado componentes propios. Usa la pestaña "Crear Componente" o "Importar Librería Externa".
              </Typography>
            ) : (
              userComponents.map((comp) => (
                <Paper
                  key={comp.id}
                  variant="outlined"
                  sx={{ p: 1.5, borderRadius: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}
                >
                  <Box>
                    <Typography variant="subtitle2" fontWeight={800}>
                      {comp.name} · <Typography component="span" variant="caption" color="primary">{comp.pins.length} pines</Typography>
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {comp.libraryName} · {comp.description}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 0.75 }}>
                    <Tooltip title="Editar componente">
                      <IconButton size="small" color="primary" onClick={() => handleLoadForEdit(comp)}>
                        <EditRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Eliminar componente">
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() =>
                          onChangeUserComponents(
                            userComponents.filter((x) => x.id !== comp.id),
                            `Componente "${comp.name}" eliminado.`,
                          )
                        }
                      >
                        <DeleteOutlineRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                </Paper>
              ))
            )}
          </Box>
        )}
      </DialogContent>

      <Divider />

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>Cerrar</Button>
        {tab === 'create' && (
          <Button variant="contained" color="primary" startIcon={<SaveRoundedIcon />} onClick={handleSaveComponent}>
            {editingId ? 'Guardar Cambios' : 'Guardar Componente en Catálogo'}
          </Button>
        )}
        {tab === 'import' && (
          <Button
            variant="contained"
            color="secondary"
            disabled={importPreview.length === 0}
            onClick={handleConfirmImport}
          >
            Importar ({importPreview.length}) al Catálogo
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};
