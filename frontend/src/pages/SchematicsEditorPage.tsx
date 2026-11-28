import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Switch,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import ImageRoundedIcon from '@mui/icons-material/ImageRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import DeleteSweepRoundedIcon from '@mui/icons-material/DeleteSweepRounded';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import CableRoundedIcon from '@mui/icons-material/CableRounded';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import SmartToyRoundedIcon from '@mui/icons-material/SmartToyRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { ModuleDatasheetCardModal } from '../components/ide/ModuleDatasheetCardModal';
import { useIdeWorkspace } from '../context/IdeWorkspaceContext';
import { projectsApi } from '../lib/api';
import { BOARD_PROFILE_LIST, getBoardProfile } from '../lib/boardProfiles';
import type { BoardProfileId } from '../lib/boardProfiles';
import {
  buildBoardSchematicTemplate,
  getHardwareModuleByType,
  MODULE_CATEGORY_LABELS,
  MODULE_CATEGORY_ORDER,
  MODULE_CATEGORY_SHORT_LABELS,
} from '../lib/hardwareModules';
import type { HardwareModuleCategory, HardwareModuleSpec } from '../lib/hardwareModules';
import { buildDefaultSchematicForBoard } from '../lib/projectSync';
import type { SchematicPayload } from '../lib/projectSync';

interface ComponentPin {
  id: string;
  label: string;
  dx: number;
  dy: number;
}

interface SchematicComponent {
  id: string;
  type: string;
  label: string;
  value?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  autoSynced?: boolean;
  boardProfileId?: BoardProfileId;
  hasIntegratedOled?: boolean;
  pins: ComponentPin[];
}

interface SchematicWire {
  id: string;
  fromCompId: string;
  fromPinId: string;
  toCompId: string;
  toPinId: string;
  color: string;
  autoSynced?: boolean;
}

interface PaletteTemplate {
  type: string;
  label: string;
  defaultValue?: string;
  width: number;
  height: number;
  color: string;
  bomName: string;
  unitCostUsd: number;
  badgeIcon?: string;
  boardProfileId?: BoardProfileId;
  hasIntegratedOled?: boolean;
  moduleSpec?: HardwareModuleSpec;
  pins: ComponentPin[];
}

type PaletteTabKey = 'boards' | HardwareModuleCategory;

const VIEWBOX_WIDTH = 920;
const VIEWBOX_HEIGHT = 560;

const WIRE_COLORS = [
  { label: 'Señal (Cian)', value: '#00D4FF' },
  { label: 'VCC (Rojo)', value: '#EF4444' },
  { label: 'GND (Gris/Negro)', value: '#94A3B8' },
  { label: 'PWM (Ámbar)', value: '#F59E0B' },
  { label: 'I2C/Datos (Magenta)', value: '#FF00E5' },
  { label: 'OLED/Aux (Turquesa)', value: '#00F5D4' },
];

export const SchematicsEditorPage: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const svgRef = useRef<SVGSVGElement | null>(null);

  const {
    projects,
    loadingProjects,
    activeProjectId,
    activeProject,
    hardwareModules,
    assistantMode,
    setAssistantMode,
    boardProfileId,
    boardProfile,
    schematicData,
    usedPins,
    activeModuleTypes,
    selectProject,
    upsertProjectLocal,
    setBoardProfileId,
    setSchematicDataLive,
    syncBlocksToSchematicNow,
  } = useIdeWorkspace();

  const [saving, setSaving] = useState(false);
  const [paletteTab, setPaletteTab] = useState<PaletteTabKey>('boards');
  const [paletteQuery, setPaletteQuery] = useState('');
  const [datasheetModule, setDatasheetModule] = useState<HardwareModuleSpec | null>(null);
  const [components, setComponents] = useState<SchematicComponent[]>([]);
  const [wires, setWires] = useState<SchematicWire[]>([]);
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [wireColor, setWireColor] = useState('#00D4FF');
  const [wireStart, setWireStart] = useState<{ compId: string; pinId: string } | null>(null);
  const [dragging, setDragging] = useState<{ compId: string; offsetX: number; offsetY: number } | null>(null);
  const [snackbar, setSnackbar] = useState('');

  // Sincronizar ?projectId con el contexto compartido
  useEffect(() => {
    const qId = searchParams.get('projectId');
    if (qId && projects.some((p) => p.id === qId) && qId !== activeProjectId) {
      selectProject(qId);
    }
  }, [searchParams, projects, activeProjectId, selectProject]);

  // Construir paleta agrupada: 8 placas MCU + 8 categorías comerciales (fusionando módulos Admin)
  const boardPalette = useMemo<PaletteTemplate[]>(
    () =>
      BOARD_PROFILE_LIST.map((bp) => {
        const tpl = buildBoardSchematicTemplate(bp);
        return {
          ...tpl,
          badgeIcon: bp.hasIntegratedOled ? '🖥️' : '⚡',
        };
      }),
    [],
  );

  const modulePalettes = useMemo(() => {
    const grouped: Record<HardwareModuleCategory, PaletteTemplate[]> = {
      SENSORS: [],
      MOTORS: [],
      RELAYS: [],
      LIGHT_SOUND: [],
      DISPLAYS: [],
      COMMUNICATION: [],
      POWER: [],
      SIGNAL_ADAPTATION: [],
    };
    for (const m of hardwareModules) {
      if (!grouped[m.category]) continue;
      grouped[m.category].push({
        type: m.type,
        label: m.shortLabel,
        defaultValue: m.defaultValue,
        width: m.width,
        height: m.height,
        color: m.color,
        bomName: m.bomName,
        unitCostUsd: m.unitCostUsd,
        badgeIcon: m.badgeIcon,
        moduleSpec: m,
        pins: m.pins.map((p) => ({ id: p.id, label: p.label, dx: p.dx, dy: p.dy })),
      });
    }
    return grouped;
  }, [hardwareModules]);

  const allTemplates = useMemo<PaletteTemplate[]>(
    () => [
      ...boardPalette,
      ...MODULE_CATEGORY_ORDER.flatMap((cat) => modulePalettes[cat]),
    ],
    [boardPalette, modulePalettes],
  );

  // Hidratar lienzo desde el contexto compartido (o schematicData en BD o default de la placa)
  useEffect(() => {
    const source = (schematicData || activeProject?.schematicData) as SchematicPayload | null | undefined;
    if (source && Array.isArray(source.components) && source.components.length > 0) {
      const normalizedComps: SchematicComponent[] = source.components.map((c, idx) => ({
        id: c.id,
        type: c.type,
        label: c.label,
        value: c.value,
        x: typeof c.x === 'number' ? c.x : 80 + idx * 140,
        y: typeof c.y === 'number' ? c.y : 60 + idx * 40,
        width: typeof c.width === 'number' ? c.width : 120,
        height: typeof c.height === 'number' ? c.height : 72,
        color: c.color || '#00D4FF',
        autoSynced: c.autoSynced,
        boardProfileId: c.boardProfileId,
        hasIntegratedOled: c.hasIntegratedOled,
        pins: Array.isArray(c.pins) ? c.pins : [],
      }));
      setComponents(normalizedComps);
      setWires(Array.isArray(source.wires) ? (source.wires as SchematicWire[]) : []);
    } else {
      const def = buildDefaultSchematicForBoard(boardProfile);
      setComponents((def.components || []) as SchematicComponent[]);
      setWires((def.wires || []) as SchematicWire[]);
    }
    setSelectedCompId(null);
    setWireStart(null);
  }, [activeProject?.id, schematicData, boardProfile]);

  const selectedComp = components.find((c) => c.id === selectedCompId) || null;
  const selectedCompSpec = useMemo(
    () => (selectedComp ? getHardwareModuleByType(selectedComp.type, hardwareModules) : undefined),
    [selectedComp, hardwareModules],
  );

  const pushLiveSchematic = (nextComps: SchematicComponent[], nextWires: SchematicWire[]) => {
    setSchematicDataLive({
      components: nextComps,
      wires: nextWires,
      meta: {
        boardProfileId,
        syncedAt: new Date().toISOString(),
      },
    });
  };

  /**
   * Conversión exacta de coordenadas de puntero del navegador a coordenadas SVG viewBox (920×560).
   */
  const clientToSvgCoords = (clientX: number, clientY: number) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = rect.width > 0 ? VIEWBOX_WIDTH / rect.width : 1;
    const scaleY = rect.height > 0 ? VIEWBOX_HEIGHT / rect.height : 1;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const handleAddComponent = (tpl: PaletteTemplate) => {
    const count = components.filter((c) => c.type === tpl.type).length + 1;
    const newComp: SchematicComponent = {
      id: `comp-${tpl.type.replace(/[^a-z0-9]/gi, '_')}-${Date.now()}`,
      type: tpl.type,
      label: tpl.boardProfileId ? tpl.label : `${tpl.label} ${count}`,
      value: tpl.defaultValue,
      x: tpl.boardProfileId ? 60 : 320 + ((components.length * 40) % 380),
      y: tpl.boardProfileId ? 40 : 60 + ((components.length * 36) % 280),
      width: tpl.width,
      height: tpl.height,
      color: tpl.color,
      boardProfileId: tpl.boardProfileId,
      hasIntegratedOled: tpl.hasIntegratedOled,
      pins: tpl.pins,
    };
    const nextComps = [...components, newComp];
    setComponents(nextComps);
    setSelectedCompId(newComp.id);
    if (tpl.boardProfileId) {
      setBoardProfileId(tpl.boardProfileId);
    }
    pushLiveSchematic(nextComps, wires);
  };

  const handleInsertModuleSpec = (mod: HardwareModuleSpec) => {
    handleAddComponent({
      type: mod.type,
      label: mod.shortLabel,
      defaultValue: mod.defaultValue,
      width: mod.width,
      height: mod.height,
      color: mod.color,
      bomName: mod.bomName,
      unitCostUsd: mod.unitCostUsd,
      badgeIcon: mod.badgeIcon,
      moduleSpec: mod,
      pins: mod.pins.map((p) => ({ id: p.id, label: p.label, dx: p.dx, dy: p.dy })),
    });
    setSnackbar(`Módulo "${mod.shortLabel}" añadido al esquemático.`);
  };

  const handleSyncFromBlocks = () => {
    const synced = syncBlocksToSchematicNow();
    setComponents((synced.components || []) as SchematicComponent[]);
    setWires((synced.wires || []) as SchematicWire[]);
    setSnackbar(
      `Sincronizado con ${boardProfile.shortName} y ${activeModuleTypes.length} módulo(s) del Editor de Bloques.`,
    );
  };

  const getPinPosition = (compId: string, pinId: string) => {
    const comp = components.find((c) => c.id === compId);
    const pin = comp?.pins.find((p) => p.id === pinId);
    if (!comp || !pin) return null;
    return { x: comp.x + pin.dx, y: comp.y + pin.dy };
  };

  const handlePinClick = (e: React.MouseEvent, compId: string, pinId: string) => {
    e.stopPropagation();
    if (!wireStart) {
      setWireStart({ compId, pinId });
      setSnackbar('Pin origen seleccionado. Haz clic en el pin destino para conectar.');
      return;
    }
    if (wireStart.compId === compId && wireStart.pinId === pinId) {
      setWireStart(null);
      return;
    }
    const newWire: SchematicWire = {
      id: `wire-${Date.now()}`,
      fromCompId: wireStart.compId,
      fromPinId: wireStart.pinId,
      toCompId: compId,
      toPinId: pinId,
      color: wireColor,
    };
    const nextWires = [...wires, newWire];
    setWires(nextWires);
    setWireStart(null);
    pushLiveSchematic(components, nextWires);
    setSnackbar('Conexión creada correctamente.');
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!dragging || !svgRef.current) return;
    const pt = clientToSvgCoords(e.clientX, e.clientY);
    const rawX = pt.x - dragging.offsetX;
    const rawY = pt.y - dragging.offsetY;
    const snapX = Math.max(10, Math.min(VIEWBOX_WIDTH - 60, Math.round(rawX / 20) * 20));
    const snapY = Math.max(10, Math.min(VIEWBOX_HEIGHT - 40, Math.round(rawY / 20) * 20));

    setComponents((prev) =>
      prev.map((c) => (c.id === dragging.compId ? { ...c, x: snapX, y: snapY } : c)),
    );
  };

  const handleMouseUp = () => {
    if (dragging) {
      setDragging(null);
      pushLiveSchematic(components, wires);
    }
  };

  const handleSave = async () => {
    if (!activeProject) {
      setSnackbar('Crea o selecciona un proyecto primero para guardar el esquemático.');
      return;
    }
    setSaving(true);
    try {
      const payload: SchematicPayload = {
        components,
        wires,
        meta: {
          boardProfileId,
          syncedAt: new Date().toISOString(),
        },
      };
      const updated = await projectsApi.update(activeProject.id, {
        boardType: boardProfile.backendBoardType,
        schematicData: payload,
      });
      upsertProjectLocal(updated);
      setSchematicDataLive(payload);
      setSnackbar(`Esquemático guardado en "${updated.name}" (${boardProfile.shortName}).`);
    } catch (err: unknown) {
      setSnackbar(err instanceof Error ? err.message : 'Error al guardar esquemático.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgRef.current);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeProject?.name || 'esquematico').replace(/\s+/g, '_')}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgRef.current);
    const img = new Image();
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 2400;
      canvas.height = 1460;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = isDark ? '#031C1D' : '#F8FFFE';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${(activeProject?.name || 'esquematico').replace(/\s+/g, '_')}_HD.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const bomItems = useMemo(() => {
    const counts = new Map<string, { qty: number; unitCost: number }>();
    for (const c of components) {
      const tpl = allTemplates.find((t) => t.type === c.type);
      const mod = getHardwareModuleByType(c.type, hardwareModules);
      const board = c.boardProfileId ? getBoardProfile(c.boardProfileId) : undefined;
      const name = board?.bomName || mod?.bomName || tpl?.bomName || c.label;
      const unitCost = board?.unitCostUsd ?? mod?.unitCostUsd ?? tpl?.unitCostUsd ?? 0.5;
      const current = counts.get(name);
      counts.set(name, { qty: (current?.qty || 0) + 1, unitCost });
    }
    return Array.from(counts.entries()).map(([name, info]) => ({
      name,
      qty: info.qty,
      unitCost: info.unitCost,
      subtotal: info.qty * info.unitCost,
    }));
  }, [components, allTemplates, hardwareModules]);

  const totalBomCost = useMemo(
    () => bomItems.reduce((acc, item) => acc + item.subtotal, 0),
    [bomItems],
  );

  const handleExportBomCsv = () => {
    const header = 'Componente,Cantidad,Costo Unitario (USD),Subtotal (USD)\n';
    const rows = bomItems
      .map((i) => `"${i.name}",${i.qty},${i.unitCost.toFixed(2)},${i.subtotal.toFixed(2)}`)
      .join('\n');
    const totalRow = `\n"TOTAL ESTIMADO",,,${totalBomCost.toFixed(2)}`;
    const blob = new Blob([header + rows + totalRow], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeProject?.name || 'bom_magia').replace(/\s+/g, '_')}_BOM.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activePaletteItems = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    if (q) {
      return allTemplates.filter(
        (t) =>
          t.label.toLowerCase().includes(q) ||
          (t.defaultValue || '').toLowerCase().includes(q) ||
          (t.moduleSpec?.name || '').toLowerCase().includes(q) ||
          (t.moduleSpec?.interfaceType || '').toLowerCase().includes(q),
      );
    }
    return paletteTab === 'boards' ? boardPalette : modulePalettes[paletteTab];
  }, [paletteQuery, paletteTab, allTemplates, boardPalette, modulePalettes]);

  return (
    <DashboardLayout title="Editor de Esquemáticos">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* Barra de herramientas superior */}
        <Paper
          sx={{
            p: 2,
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            {loadingProjects ? (
              <CircularProgress size={20} />
            ) : (
              <FormControl size="small" sx={{ minWidth: 200 }}>
                <InputLabel>Proyecto Activo</InputLabel>
                <Select
                  value={activeProjectId}
                  label="Proyecto Activo"
                  onChange={(e) => {
                    selectProject(e.target.value);
                    setSearchParams({ projectId: e.target.value });
                  }}
                >
                  {projects.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.name} ({p.id === activeProjectId ? boardProfile.shortName : p.boardType})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}

            <FormControl size="small" sx={{ minWidth: 165 }}>
              <InputLabel>Color de Cable</InputLabel>
              <Select
                value={wireColor}
                label="Color de Cable"
                onChange={(e) => setWireColor(e.target.value)}
              >
                {WIRE_COLORS.map((wc) => (
                  <MenuItem key={wc.value} value={wc.value}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: wc.value }} />
                      {wc.label}
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={`Placa: ${boardProfile.shortName}`}
              sx={{ fontWeight: 700 }}
            />

            <Tooltip title="Alternar sugerencias del Modo Asistido (sincronización siempre activa)" arrow>
              <FormControlLabel
                sx={{ m: 0 }}
                control={
                  <Switch
                    size="small"
                    checked={assistantMode}
                    onChange={(_, checked) => setAssistantMode(checked)}
                    color="primary"
                  />
                }
                label={
                  <Typography variant="caption" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
                    <SmartToyRoundedIcon sx={{ fontSize: 15 }} />
                    Asistente: {assistantMode ? 'ON' : 'OFF'}
                  </Typography>
                }
              />
            </Tooltip>

            {wireStart && (
              <Chip
                icon={<CableRoundedIcon />}
                label="Conectando cable... clic en pin destino"
                color="secondary"
                onDelete={() => setWireStart(null)}
              />
            )}
          </Box>

          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Tooltip title="Importar placa y módulos usados actualmente en el Editor de Bloques">
              <Button
                size="small"
                variant="outlined"
                color="primary"
                startIcon={<SyncRoundedIcon />}
                onClick={handleSyncFromBlocks}
              >
                Sincronizar Bloques ({usedPins.length})
              </Button>
            </Tooltip>
            <Button
              size="small"
              variant="contained"
              color="primary"
              startIcon={<ExtensionRoundedIcon />}
              endIcon={<ArrowForwardRoundedIcon />}
              onClick={() => {
                pushLiveSchematic(components, wires);
                navigate(activeProject ? `/blocks?projectId=${activeProject.id}` : '/blocks');
              }}
              sx={{ fontWeight: 800 }}
            >
              Continuar a Programar Bloques
            </Button>
            <Button
              size="small"
              variant="contained"
              color="success"
              startIcon={<SaveRoundedIcon />}
              disabled={saving}
              onClick={handleSave}
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </Button>
            <Button size="small" variant="outlined" startIcon={<DownloadRoundedIcon />} onClick={handleExportSvg}>
              SVG
            </Button>
            <Button size="small" variant="outlined" startIcon={<ImageRoundedIcon />} onClick={handleExportPng}>
              PNG
            </Button>
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<PlayArrowRoundedIcon />}
              onClick={() =>
                navigate(activeProject ? `/simulator?projectId=${activeProject.id}` : '/simulator')
              }
            >
              Simular
            </Button>
            <Tooltip title="Limpiar lienzo">
              <IconButton
                size="small"
                color="error"
                onClick={() => {
                  setComponents([]);
                  setWires([]);
                  setSelectedCompId(null);
                  pushLiveSchematic([], []);
                }}
              >
                <DeleteSweepRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        </Paper>

        {/* Workspace 3 Columnas: Paleta 8 Categorías | Lienzo SVG | Propiedades & BOM */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '280px minmax(0, 1fr) 265px' },
            gap: 2,
            minHeight: 560,
          }}
        >
          {/* Selector Categorizado de Placas + 8 Familias Comerciales con Ficha Técnica */}
          <Paper
            sx={{
              p: 1.5,
              borderRadius: 3,
              border: '1px solid',
              borderColor: 'divider',
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
              maxHeight: 640,
              overflow: 'hidden',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography variant="subtitle2" fontWeight={800} color="primary">
                Placas y Módulos ({hardwareModules.length})
              </Typography>
              <Chip size="small" label="8 cat." variant="outlined" sx={{ height: 20, fontSize: '0.68rem' }} />
            </Box>

            <TextField
              size="small"
              fullWidth
              placeholder="Buscar módulo (DHT22, LoRa, Buck...)"
              value={paletteQuery}
              onChange={(e) => setPaletteQuery(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon sx={{ fontSize: 16 }} />
                  </InputAdornment>
                ),
                sx: { fontSize: '0.78rem' },
              }}
            />

            {!paletteQuery.trim() && (
              <Tabs
                value={paletteTab}
                onChange={(_, val: PaletteTabKey) => setPaletteTab(val)}
                variant="scrollable"
                scrollButtons="auto"
                sx={{
                  minHeight: 32,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  '& .MuiTab-root': { minHeight: 32, py: 0.4, px: 1, fontSize: '0.7rem', fontWeight: 700 },
                }}
              >
                <Tab value="boards" label="Placas" />
                {MODULE_CATEGORY_ORDER.map((cat) => (
                  <Tab key={cat} value={cat} label={MODULE_CATEGORY_SHORT_LABELS[cat]} />
                ))}
              </Tabs>
            )}

            <Typography variant="caption" color="text.secondary">
              {paletteQuery.trim()
                ? `${activePaletteItems.length} resultados · clic para insertar o ℹ️ ficha técnica:`
                : paletteTab === 'boards'
                  ? 'Placas ESP32 / ESP8266 OLED / Arduino / STM32:'
                  : `${MODULE_CATEGORY_LABELS[paletteTab]}:`}
            </Typography>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, overflowY: 'auto', pr: 0.5 }}>
              {activePaletteItems.map((tpl) => (
                <Box
                  key={tpl.type}
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
                >
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => handleAddComponent(tpl)}
                    sx={{
                      flexGrow: 1,
                      minWidth: 0,
                      justifyContent: 'flex-start',
                      textAlign: 'left',
                      borderColor: `${tpl.color}55`,
                      color: 'text.primary',
                      py: 0.7,
                      px: 1,
                      textTransform: 'none',
                    }}
                  >
                    <Box
                      sx={{
                        width: 9,
                        height: 9,
                        borderRadius: '50%',
                        bgcolor: tpl.color,
                        mr: 0.85,
                        flexShrink: 0,
                      }}
                    />
                    <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                      <Typography variant="caption" fontWeight={700} noWrap sx={{ display: 'block' }}>
                        {tpl.badgeIcon ? `${tpl.badgeIcon} ` : ''}
                        {tpl.label}
                      </Typography>
                      {tpl.defaultValue && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontSize: '0.64rem', display: 'block' }}
                          noWrap
                        >
                          {tpl.defaultValue}
                        </Typography>
                      )}
                    </Box>
                  </Button>

                  {tpl.moduleSpec && (
                    <Tooltip title="Ver Ficha Técnica, Ventajas y Desventajas" arrow>
                      <IconButton
                        size="small"
                        color="primary"
                        onClick={() => setDatasheetModule(tpl.moduleSpec!)}
                        sx={{
                          border: '1px solid',
                          borderColor: 'divider',
                          borderRadius: 1.5,
                          p: 0.65,
                        }}
                      >
                        <InfoOutlinedIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  )}
                </Box>
              ))}
            </Box>
          </Paper>

          {/* Lienzo Interactivo SVG (Circuit Canvas MagIA-Control) */}
          <Paper
            sx={{
              borderRadius: 3,
              border: '1px solid',
              borderColor: isDark ? 'rgba(0, 245, 212, 0.3)' : 'divider',
              backgroundColor: isDark ? '#031C1D' : '#F8FFFE',
              overflow: 'hidden',
              position: 'relative',
              minHeight: 540,
            }}
          >
            <svg
              ref={svgRef}
              width="100%"
              height="100%"
              viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
              style={{ display: 'block', userSelect: 'none', cursor: dragging ? 'grabbing' : 'default' }}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onClick={() => {
                setSelectedCompId(null);
                setWireStart(null);
              }}
            >
              <defs>
                <pattern id="magiaGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path
                    d="M 20 0 L 0 0 0 20"
                    fill="none"
                    stroke={isDark ? 'rgba(0,245,212,0.10)' : 'rgba(13,148,136,0.12)'}
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#magiaGrid)" />

              {/* Cables Ortogonales */}
              {wires.map((wire) => {
                const p1 = getPinPosition(wire.fromCompId, wire.fromPinId);
                const p2 = getPinPosition(wire.toCompId, wire.toPinId);
                if (!p1 || !p2) return null;
                const midX = Math.round((p1.x + p2.x) / 2);
                const d = `M ${p1.x} ${p1.y} L ${midX} ${p1.y} L ${midX} ${p2.y} L ${p2.x} ${p2.y}`;
                return (
                  <g
                    key={wire.id}
                    style={{ cursor: 'pointer' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      const nextWires = wires.filter((w) => w.id !== wire.id);
                      setWires(nextWires);
                      pushLiveSchematic(components, nextWires);
                      setSnackbar('Cable eliminado.');
                    }}
                  >
                    <path d={d} fill="none" stroke="transparent" strokeWidth="12" />
                    <path
                      d={d}
                      fill="none"
                      stroke={wire.color}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                );
              })}

              {/* Componentes y Placas */}
              {components.map((comp) => {
                const isSelected = comp.id === selectedCompId;
                return (
                  <g
                    key={comp.id}
                    transform={`translate(${comp.x}, ${comp.y})`}
                    style={{ cursor: 'grab' }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      const pt = clientToSvgCoords(e.clientX, e.clientY);
                      setSelectedCompId(comp.id);
                      setDragging({
                        compId: comp.id,
                        offsetX: pt.x - comp.x,
                        offsetY: pt.y - comp.y,
                      });
                    }}
                  >
                    <rect
                      width={comp.width}
                      height={comp.height}
                      rx={10}
                      fill={isDark ? '#0B2428' : '#FFFFFF'}
                      stroke={isSelected ? '#FF00E5' : comp.color}
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    <rect width={comp.width} height={22} rx={8} fill={`${comp.color}30`} />
                    <text
                      x={comp.width / 2}
                      y={15}
                      textAnchor="middle"
                      fill={isDark ? '#FFFFFF' : '#0F172A'}
                      fontSize="10.5"
                      fontWeight="700"
                    >
                      {comp.label}
                    </text>

                    {/* Pantalla OLED 0.96" integrada para esp8266_oled_096 */}
                    {comp.hasIntegratedOled && (
                      <g>
                        <rect
                          x={comp.width / 2 - 46}
                          y={26}
                          width={92}
                          height={40}
                          rx={4}
                          fill="#020B12"
                          stroke="#00F5D4"
                          strokeWidth="1.4"
                        />
                        <text
                          x={comp.width / 2}
                          y={44}
                          textAnchor="middle"
                          fill="#00F5D4"
                          fontSize="8.5"
                          fontWeight="800"
                        >
                          OLED 0.96" I2C
                        </text>
                        <text
                          x={comp.width / 2}
                          y={57}
                          textAnchor="middle"
                          fill="#A855F7"
                          fontSize="7"
                          fontWeight="700"
                        >
                          SDA:G14 · SCL:G12
                        </text>
                      </g>
                    )}

                    {comp.value && !comp.hasIntegratedOled && (
                      <text
                        x={comp.width / 2}
                        y={Math.min(comp.height - 10, comp.height / 2 + 10)}
                        textAnchor="middle"
                        fill={comp.color}
                        fontSize="9.5"
                        fontWeight="600"
                      >
                        {comp.value}
                      </text>
                    )}

                    {/* Pines conectables */}
                    {comp.pins.map((pin) => {
                      const isOrigin =
                        wireStart?.compId === comp.id && wireStart?.pinId === pin.id;
                      const isLeft = pin.dx === 0;
                      return (
                        <g
                          key={pin.id}
                          style={{ cursor: 'crosshair' }}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => handlePinClick(e, comp.id, pin.id)}
                        >
                          <circle
                            cx={pin.dx}
                            cy={pin.dy}
                            r={isOrigin ? 6.5 : 4.8}
                            fill={isOrigin ? '#FF00E5' : '#00D4FF'}
                            stroke="#031C1D"
                            strokeWidth="1.6"
                          />
                          <text
                            x={isLeft ? 9 : comp.width - 9}
                            y={pin.dy + 3}
                            textAnchor={isLeft ? 'start' : 'end'}
                            fill={isDark ? '#CBD5E1' : '#334155'}
                            fontSize="8"
                            fontWeight="600"
                          >
                            {pin.label}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              })}
            </svg>
          </Paper>

          {/* Inspector de Propiedades + Vista Previa Técnica + BOM */}
          <Paper
            sx={{
              p: 2,
              borderRadius: 3,
              border: '1px solid',
              borderColor: 'divider',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            <Box>
              <Typography variant="subtitle2" fontWeight={800} color="secondary">
                Inspector de Componente
              </Typography>
              {selectedComp ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, mt: 1.25 }}>
                  <TextField
                    size="small"
                    label="Etiqueta"
                    value={selectedComp.label}
                    onChange={(e) => {
                      const next = components.map((c) =>
                        c.id === selectedComp.id ? { ...c, label: e.target.value } : c,
                      );
                      setComponents(next);
                      pushLiveSchematic(next, wires);
                    }}
                  />
                  <TextField
                    size="small"
                    label="Valor / Especificación"
                    value={selectedComp.value || ''}
                    onChange={(e) => {
                      const next = components.map((c) =>
                        c.id === selectedComp.id ? { ...c, value: e.target.value } : c,
                      );
                      setComponents(next);
                      pushLiveSchematic(next, wires);
                    }}
                  />
                  {selectedCompSpec && (
                    <Paper
                      variant="outlined"
                      sx={{
                        p: 1,
                        borderRadius: 2,
                        borderColor: 'rgba(0, 245, 212, 0.35)',
                        bgcolor: isDark ? 'rgba(0, 245, 212, 0.06)' : 'rgba(13, 148, 136, 0.05)',
                      }}
                    >
                      <Typography variant="caption" fontWeight={800} color="primary" sx={{ display: 'block' }}>
                        {selectedCompSpec.voltageRange} · {selectedCompSpec.interfaceType}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.35, lineHeight: 1.35 }}>
                        {selectedCompSpec.esp32CompatibilityNote}
                      </Typography>
                      <Button
                        fullWidth
                        size="small"
                        variant="outlined"
                        color="primary"
                        startIcon={<InfoOutlinedIcon />}
                        onClick={() => setDatasheetModule(selectedCompSpec)}
                        sx={{ mt: 1, fontWeight: 700 }}
                      >
                        Ficha Técnica (Ventajas/Desv.)
                      </Button>
                    </Paper>
                  )}
                  <Button
                    size="small"
                    color="error"
                    variant="outlined"
                    startIcon={<DeleteOutlineRoundedIcon />}
                    onClick={() => {
                      const nextComps = components.filter((c) => c.id !== selectedComp.id);
                      const nextWires = wires.filter(
                        (w) =>
                          w.fromCompId !== selectedComp.id && w.toCompId !== selectedComp.id,
                      );
                      setComponents(nextComps);
                      setWires(nextWires);
                      setSelectedCompId(null);
                      pushLiveSchematic(nextComps, nextWires);
                    }}
                  >
                    Eliminar Componente
                  </Button>
                </Box>
              ) : (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  Haz clic en un componente para editarlo o ver su ficha técnica, arrástralo sobre la rejilla
                  o conecta dos pines azules para crear un cable.
                </Typography>
              )}
            </Box>

            <Divider />

            <Box sx={{ flexGrow: 1 }}>
              <Typography variant="subtitle2" fontWeight={800} color="primary" gutterBottom>
                Lista de Materiales (BOM)
              </Typography>
              {bomItems.length === 0 ? (
                <Typography variant="caption" color="text.secondary">
                  Agrega componentes o sincroniza desde el Editor de Bloques para generar el BOM.
                </Typography>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, mb: 2 }}>
                  {bomItems.map((item) => (
                    <Box
                      key={item.name}
                      sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 0.75 }}
                    >
                      <Typography variant="caption" noWrap sx={{ flexGrow: 1 }}>
                        {item.name}
                      </Typography>
                      <Typography variant="caption" color="success.main" fontWeight={700}>
                        ${item.subtotal.toFixed(2)}
                      </Typography>
                      <Chip label={`×${item.qty}`} size="small" sx={{ height: 20 }} />
                    </Box>
                  ))}
                  <Divider sx={{ my: 0.5 }} />
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" fontWeight={800}>
                      Costo Estimado Total:
                    </Typography>
                    <Chip
                      label={`$${totalBomCost.toFixed(2)} USD`}
                      size="small"
                      color="success"
                      sx={{ fontWeight: 800, height: 22 }}
                    />
                  </Box>
                </Box>
              )}

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Button
                  fullWidth
                  size="small"
                  variant="outlined"
                  color="secondary"
                  startIcon={<LocationOnRoundedIcon />}
                  disabled={bomItems.length === 0}
                  onClick={() =>
                    navigate(
                      `/materiales?items=${encodeURIComponent(bomItems.map((b) => b.name).join(','))}`,
                    )
                  }
                >
                  Buscar BOM en mi Ciudad
                </Button>
                <Button
                  fullWidth
                  size="small"
                  variant="text"
                  startIcon={<DownloadRoundedIcon />}
                  disabled={bomItems.length === 0}
                  onClick={handleExportBomCsv}
                >
                  Exportar BOM (.CSV)
                </Button>
              </Box>
            </Box>

            <Alert severity="info" sx={{ py: 0.5, fontSize: '0.75rem' }}>
              Catálogo sincronizado con <code>ide.customHardwareModules</code> y respaldado en <code>schematicData</code>.
            </Alert>
          </Paper>
        </Box>
      </Box>

      <ModuleDatasheetCardModal
        module={datasheetModule}
        open={Boolean(datasheetModule)}
        onClose={() => setDatasheetModule(null)}
        onInsertToSchematic={handleInsertModuleSpec}
      />

      <Snackbar
        open={Boolean(snackbar)}
        autoHideDuration={3200}
        onClose={() => setSnackbar('')}
        message={snackbar}
      />
    </DashboardLayout>
  );
};
