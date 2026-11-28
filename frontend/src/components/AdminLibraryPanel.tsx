import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import CategoryRoundedIcon from '@mui/icons-material/CategoryRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import FormatListNumberedRoundedIcon from '@mui/icons-material/FormatListNumberedRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { libraryApi, systemSettingsApi } from '../lib/api';
import type {
  LibraryCategoryItem,
  LibraryChapterItem,
  LibraryResourceItem,
} from '../lib/api';

interface AdminLibraryPanelProps {
  onNotify: (msg: string) => void;
}

const SPINE_PALETTE = [
  '#00F5D4',
  '#FF00E5',
  '#00FF87',
  '#38BDF8',
  '#F59E0B',
  '#A855F7',
  '#F97316',
  '#EC4899',
  '#10B981',
  '#6366F1',
];

const RESOURCE_TYPES = [
  { value: 'TUTORIAL', label: '🎓 Tutorial' },
  { value: 'YOUTUBE', label: '🎬 Video YouTube' },
  { value: 'DATASHEET', label: '📄 Datasheet' },
  { value: 'PDF_GUIDE', label: '📘 Guía / PDF' },
  { value: 'WEB_TOOL', label: '🌐 Web / Documentación' },
  { value: 'SIMULATOR', label: '⚡ Simulador' },
];

export const AdminLibraryPanel: React.FC<AdminLibraryPanelProps> = ({ onNotify }) => {
  const [subTab, setSubTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [categories, setCategories] = useState<LibraryCategoryItem[]>([]);
  const [resources, setResources] = useState<LibraryResourceItem[]>([]);
  const [subtopics, setSubtopics] = useState<string[]>([]);
  const [filterCat, setFilterCat] = useState<string>('all');
  const [searchText, setSearchText] = useState('');

  // Configuración del Buscador Especializado de Datasheets (SystemSetting)
  const [datasheetUrlTpl, setDatasheetUrlTpl] = useState(
    'https://www.alldatasheet.com/view.jsp?Searchword={QUERY}',
  );
  const [datasheetCatSlug, setDatasheetCatSlug] = useState('datasheets');
  const [savingSearchCfg, setSavingSearchCfg] = useState(false);

  // Modal Categoría
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catForm, setCatForm] = useState({
    name: '',
    slug: '',
    description: '',
    defaultColor: '#00F5D4',
    orderIndex: 1,
  });

  // Modal Recurso / Libro / Tutorial
  const [resDialogOpen, setResDialogOpen] = useState(false);
  const [editingResId, setEditingResId] = useState<string | null>(null);
  const [resForm, setResForm] = useState({
    categoryId: '',
    subtopic: '',
    title: '',
    subtitle: '',
    resourceType: 'TUTORIAL',
    url: '',
    spineColor: '#00F5D4',
    summary: '',
    tags: '',
    pedagogyTier: 'ALL',
    featured: false,
    orderIndex: 0,
  });
  const [resChapters, setResChapters] = useState<LibraryChapterItem[]>([]);

  const loadLibrary = async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, pubSettings] = await Promise.all([
        libraryApi.getLibrary(),
        systemSettingsApi.getPublic().catch(() => null),
      ]);
      setCategories(data.categories);
      setResources(data.resources);
      setSubtopics(data.subtopics);
      const tpl = pubSettings?.values?.['library.datasheetSearchUrlTemplate'];
      if (typeof tpl === 'string' && tpl.trim()) setDatasheetUrlTpl(tpl.trim());
      const slug = pubSettings?.values?.['library.datasheetSearchCategorySlug'];
      if (typeof slug === 'string' && slug.trim()) setDatasheetCatSlug(slug.trim());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al cargar la Biblioteca Virtual.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDatasheetSearchConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSearchCfg(true);
    setError(null);
    try {
      await systemSettingsApi.adminUpdate([
        { key: 'library.datasheetSearchUrlTemplate', value: datasheetUrlTpl.trim() },
        { key: 'library.datasheetSearchCategorySlug', value: datasheetCatSlug.trim() },
      ]);
      onNotify('Configuración del Buscador Inteligente de Datasheets guardada.');
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al guardar la configuración del buscador.',
      );
    } finally {
      setSavingSearchCfg(false);
    }
  };

  useEffect(() => {
    loadLibrary();
  }, []);

  const filteredResources = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return resources.filter((r) => {
      if (filterCat !== 'all' && r.categoryId !== filterCat) return false;
      if (q) {
        const hay = `${r.title} ${r.subtopic || ''} ${r.tags} ${r.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [resources, filterCat, searchText]);

  const openNewCategory = () => {
    setEditingCatId(null);
    setCatForm({
      name: '',
      slug: '',
      description: '',
      defaultColor: '#00F5D4',
      orderIndex: categories.length + 1,
    });
    setCatDialogOpen(true);
  };

  const openEditCategory = (cat: LibraryCategoryItem) => {
    setEditingCatId(cat.id);
    setCatForm({
      name: cat.name,
      slug: cat.slug,
      description: cat.description || '',
      defaultColor: cat.defaultColor || '#00F5D4',
      orderIndex: cat.orderIndex,
    });
    setCatDialogOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingCatId) {
        await libraryApi.adminUpdateCategory(editingCatId, {
          name: catForm.name,
          slug: catForm.slug || undefined,
          description: catForm.description || null,
          defaultColor: catForm.defaultColor,
          orderIndex: Number(catForm.orderIndex),
        });
        onNotify(`Categoría "${catForm.name}" actualizada.`);
      } else {
        await libraryApi.adminCreateCategory({
          name: catForm.name,
          slug: catForm.slug || undefined,
          description: catForm.description || null,
          defaultColor: catForm.defaultColor,
          orderIndex: Number(catForm.orderIndex),
        });
        onNotify(`Categoría "${catForm.name}" creada en la Biblioteca Virtual.`);
      }
      setCatDialogOpen(false);
      await loadLibrary();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al guardar categoría.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (cat: LibraryCategoryItem) => {
    try {
      await libraryApi.adminDeleteCategory(cat.id);
      onNotify(`Categoría "${cat.name}" eliminada.`);
      await loadLibrary();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al eliminar categoría.');
    }
  };

  const openNewResource = () => {
    const defaultCat = categories[0];
    setEditingResId(null);
    setResForm({
      categoryId: filterCat !== 'all' ? filterCat : defaultCat?.id || '',
      subtopic: '',
      title: '',
      subtitle: '',
      resourceType: 'TUTORIAL',
      url: '',
      spineColor: defaultCat?.defaultColor || '#00F5D4',
      summary: '',
      tags: '',
      pedagogyTier: 'ALL',
      featured: false,
      orderIndex: 0,
    });
    setResChapters([]);
    setResDialogOpen(true);
  };

  const openEditResource = (res: LibraryResourceItem) => {
    setEditingResId(res.id);
    setResForm({
      categoryId: res.categoryId,
      subtopic: res.subtopic || '',
      title: res.title,
      subtitle: res.subtitle || '',
      resourceType: res.resourceType,
      url: res.url,
      spineColor: res.spineColor || '#00F5D4',
      summary: res.summary,
      tags: res.tags || '',
      pedagogyTier: res.pedagogyTier || 'ALL',
      featured: Boolean(res.featured),
      orderIndex: res.orderIndex || 0,
    });
    setResChapters(Array.isArray(res.chapters) ? res.chapters.map((c) => ({ ...c })) : []);
    setResDialogOpen(true);
  };

  const handleAddChapterRow = () => {
    setResChapters((prev) => [
      ...prev,
      {
        id: `ch-${Date.now().toString(36)}-${prev.length + 1}`,
        section: '',
        powerRating: '',
        title: '',
        resourceType: 'WEB_TOOL',
        url: '',
        note: '',
        createdBy: 'ADMIN',
      },
    ]);
  };

  const handleUpdateChapterRow = (
    idx: number,
    patch: Partial<LibraryChapterItem>,
  ) => {
    setResChapters((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    );
  };

  const handleMoveChapterRow = (idx: number, dir: -1 | 1) => {
    setResChapters((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleRemoveChapterRow = (idx: number) => {
    setResChapters((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const validChapters = resChapters
        .filter((c) => c.title.trim() && c.url.trim())
        .map((c) => ({
          id: c.id,
          ...(c.section?.trim() ? { section: c.section.trim() } : {}),
          ...(c.powerRating?.trim() ? { powerRating: c.powerRating.trim() } : {}),
          title: c.title.trim(),
          resourceType: c.resourceType || 'WEB_TOOL',
          url: c.url.trim(),
          ...(c.note?.trim() ? { note: c.note.trim() } : {}),
          createdBy: c.createdBy === 'USER' ? ('USER' as const) : ('ADMIN' as const),
        }));

      const payload = {
        categoryId: resForm.categoryId,
        subtopic: resForm.subtopic.trim() || null,
        title: resForm.title.trim(),
        subtitle: resForm.subtitle.trim() || null,
        resourceType: resForm.resourceType,
        url: resForm.url.trim(),
        spineColor: resForm.spineColor,
        summary: resForm.summary.trim(),
        tags: resForm.tags.trim(),
        pedagogyTier: resForm.pedagogyTier,
        featured: resForm.featured,
        orderIndex: Number(resForm.orderIndex),
        chapters: validChapters,
      };
      if (editingResId) {
        await libraryApi.adminUpdateResource(editingResId, payload);
        onNotify(`Libro/Recurso "${payload.title}" actualizado.`);
      } else {
        await libraryApi.adminCreateResource(payload);
        onNotify(`Libro/Recurso "${payload.title}" agregado a la Biblioteca Virtual.`);
      }
      setResDialogOpen(false);
      await loadLibrary();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al guardar libro/recurso.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteResource = async (res: LibraryResourceItem) => {
    try {
      await libraryApi.adminDeleteResource(res.id);
      onNotify(`Recurso "${res.title}" eliminado.`);
      await loadLibrary();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al eliminar recurso.');
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress color="primary" />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="h6" fontWeight={900}>
            Gestión de Biblioteca Virtual ({categories.length} Categorías · {resources.length} Libros/Tutoriales)
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Crea nuevas categorías, organiza Tutoriales por subtema y añade libros, datasheets o videos YouTube con vista previa del lomo.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" color="primary" startIcon={<AddRoundedIcon />} onClick={openNewCategory}>
            Nueva Categoría
          </Button>
          <Button variant="contained" color="secondary" startIcon={<AddRoundedIcon />} onClick={openNewResource}>
            Nuevo Libro / Tutorial
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ borderRadius: 2.5 }}>
          {error}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <Tabs
          value={subTab}
          onChange={(_, v) => setSubTab(v)}
          sx={{ borderBottom: '1px solid', borderColor: 'divider', px: 1.5 }}
        >
          <Tab icon={<MenuBookRoundedIcon />} iconPosition="start" label={`Libros y Tutoriales (${resources.length})`} />
          <Tab icon={<CategoryRoundedIcon />} iconPosition="start" label={`Categorías (${categories.length})`} />
          <Tab icon={<SearchRoundedIcon />} iconPosition="start" label="Buscador Datasheets" />
        </Tabs>

        <Box sx={{ p: 2.5 }}>
          {subTab === 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Grid container spacing={1.5}>
                <Grid item xs={12} md={5}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Filtrar por Categoría</InputLabel>
                    <Select
                      label="Filtrar por Categoría"
                      value={filterCat}
                      onChange={(e) => setFilterCat(e.target.value)}
                    >
                      <MenuItem value="all">Todas las categorías</MenuItem>
                      {categories.map((c) => (
                        <MenuItem key={c.id} value={c.id}>
                          {c.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={7}>
                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Buscar por título, subtema o etiqueta..."
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                  />
                </Grid>
              </Grid>

              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2.5 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Lomo</TableCell>
                      <TableCell>Título / Subtema</TableCell>
                      <TableCell>Categoría</TableCell>
                      <TableCell>Tipo / Nivel / Índice</TableCell>
                      <TableCell align="right">Acciones</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredResources.map((res) => (
                      <TableRow key={res.id} hover>
                        <TableCell>
                          <Box
                            sx={{
                              width: 18,
                              height: 36,
                              borderRadius: 1,
                              backgroundColor: res.spineColor,
                              border: '1px solid rgba(255,255,255,0.35)',
                            }}
                          />
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700}>
                            {res.title}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {res.subtopic ? `Tema: ${res.subtopic}` : res.subtitle || 'Sin subtema'}
                          </Typography>
                        </TableCell>
                        <TableCell>{res.categoryName}</TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                            <Chip size="small" label={res.resourceType} variant="outlined" />
                            <Chip size="small" label={res.pedagogyTier} color="primary" variant="outlined" />
                            <Chip
                              size="small"
                              color="secondary"
                              label={`${res.chapters?.length || 0} temas en índice`}
                            />
                          </Box>
                        </TableCell>
                        <TableCell align="right">
                          <Button size="small" onClick={() => openEditResource(res)}>
                            <EditRoundedIcon fontSize="small" />
                          </Button>
                          <Button size="small" color="error" onClick={() => handleDeleteResource(res)}>
                            <DeleteOutlineRoundedIcon fontSize="small" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {subTab === 1 && (
            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2.5 }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Orden</TableCell>
                    <TableCell>Color</TableCell>
                    <TableCell>Nombre / Slug</TableCell>
                    <TableCell>Descripción</TableCell>
                    <TableCell>Libros</TableCell>
                    <TableCell align="right">Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {categories.map((cat) => (
                    <TableRow key={cat.id} hover>
                      <TableCell sx={{ fontWeight: 800 }}>{cat.orderIndex}</TableCell>
                      <TableCell>
                        <Box
                          sx={{
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            backgroundColor: cat.defaultColor,
                            border: '1px solid rgba(255,255,255,0.4)',
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={800}>
                          {cat.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          <code>{cat.slug}</code>
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {cat.description || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>{cat.resourceCount ?? 0}</TableCell>
                      <TableCell align="right">
                        <Button size="small" onClick={() => openEditCategory(cat)}>
                          <EditRoundedIcon fontSize="small" />
                        </Button>
                        <Button size="small" color="error" onClick={() => handleDeleteCategory(cat)}>
                          <DeleteOutlineRoundedIcon fontSize="small" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {subTab === 2 && (
            <Box
              component="form"
              onSubmit={handleSaveDatasheetSearchConfig}
              sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 720 }}
            >
              <Alert severity="info" sx={{ borderRadius: 2.5 }}>
                Configura qué categoría de la Biblioteca activa el <strong>Dashboard Buscador Inteligente de Componentes</strong> y la plantilla URL HTTPS usada al buscar una matrícula (usa <code>{'{QUERY}'}</code>).
              </Alert>
              <FormControl fullWidth size="small">
                <InputLabel>Categoría con Modo Buscador Especializado</InputLabel>
                <Select
                  label="Categoría con Modo Buscador Especializado"
                  value={datasheetCatSlug}
                  onChange={(e) => setDatasheetCatSlug(e.target.value)}
                >
                  {categories.map((c) => (
                    <MenuItem key={c.id} value={c.slug}>
                      {c.name} ({c.slug})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                fullWidth
                size="small"
                required
                label="Plantilla URL Base HTTPS ({QUERY})"
                placeholder="https://www.alldatasheet.com/view.jsp?Searchword={QUERY}"
                helperText="Ejemplos válidos: AllDatasheet, Octopart (https://octopart.com/search?q={QUERY}) o DigiKey."
                value={datasheetUrlTpl}
                onChange={(e) => setDatasheetUrlTpl(e.target.value)}
              />
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  disabled={savingSearchCfg}
                  startIcon={<SaveRoundedIcon />}
                >
                  {savingSearchCfg ? 'Guardando...' : 'Guardar Configuración del Buscador'}
                </Button>
              </Box>
            </Box>
          )}
        </Box>
      </Paper>

      {/* Modal Crear / Editar Categoría */}
      <Dialog open={catDialogOpen} onClose={() => setCatDialogOpen(false)} maxWidth="sm" fullWidth>
        <Box component="form" onSubmit={handleSaveCategory}>
          <DialogTitle fontWeight={800}>
            {editingCatId ? 'Editar Categoría' : 'Nueva Categoría de Biblioteca'}
          </DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              size="small"
              label="Nombre de la Categoría"
              required
              value={catForm.name}
              onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))}
            />
            <Grid container spacing={1.5}>
              <Grid item xs={6}>
                <TextField
                  size="small"
                  fullWidth
                  label="Slug (opcional)"
                  placeholder="ej. energias-renovables"
                  value={catForm.slug}
                  onChange={(e) => setCatForm((p) => ({ ...p, slug: e.target.value }))}
                />
              </Grid>
              <Grid item xs={3}>
                <TextField
                  size="small"
                  fullWidth
                  type="number"
                  label="Orden"
                  value={catForm.orderIndex}
                  onChange={(e) => setCatForm((p) => ({ ...p, orderIndex: Number(e.target.value) }))}
                />
              </Grid>
              <Grid item xs={3}>
                <TextField
                  size="small"
                  fullWidth
                  type="color"
                  label="Color"
                  value={catForm.defaultColor}
                  onChange={(e) => setCatForm((p) => ({ ...p, defaultColor: e.target.value }))}
                />
              </Grid>
            </Grid>
            <TextField
              size="small"
              multiline
              rows={2}
              label="Descripción técnica"
              value={catForm.description}
              onChange={(e) => setCatForm((p) => ({ ...p, description: e.target.value }))}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => setCatDialogOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" color="primary" disabled={saving} startIcon={<SaveRoundedIcon />}>
              {saving ? 'Guardando...' : 'Guardar Categoría'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Modal Crear / Editar Libro o Tutorial con Vista Previa de Lomo */}
      <Dialog open={resDialogOpen} onClose={() => setResDialogOpen(false)} maxWidth="md" fullWidth>
        <Box component="form" onSubmit={handleSaveResource}>
          <DialogTitle fontWeight={800}>
            {editingResId ? 'Editar Libro / Tutorial' : 'Añadir Libro o Tutorial a la Estantería'}
          </DialogTitle>
          <DialogContent sx={{ pt: 1 }}>
            <Grid container spacing={2.5} alignItems="flex-start">
              <Grid item xs={12} md={9} sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
                <Grid container spacing={1.5}>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth size="small" required>
                      <InputLabel>Categoría</InputLabel>
                      <Select
                        label="Categoría"
                        value={resForm.categoryId}
                        onChange={(e) => setResForm((p) => ({ ...p, categoryId: e.target.value }))}
                      >
                        {categories.map((c) => (
                          <MenuItem key={c.id} value={c.id}>
                            {c.name}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Subtema / Serie Temática"
                      placeholder="ej. Soldadura y Herramientas, ESP32 y MicroPython"
                      value={resForm.subtopic}
                      onChange={(e) => setResForm((p) => ({ ...p, subtopic: e.target.value }))}
                    />
                  </Grid>
                </Grid>

                {subtopics.length > 0 && (
                  <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', alignItems: 'center' }}>
                    <Typography variant="caption" color="text.secondary">
                      Subtemas existentes:
                    </Typography>
                    {subtopics.slice(0, 8).map((st) => (
                      <Chip
                        key={st}
                        size="small"
                        label={st}
                        variant="outlined"
                        onClick={() => setResForm((p) => ({ ...p, subtopic: st }))}
                        sx={{ cursor: 'pointer', fontSize: '0.7rem' }}
                      />
                    ))}
                  </Box>
                )}

                <TextField
                  fullWidth
                  size="small"
                  required
                  label="Título del Libro / Tutorial"
                  value={resForm.title}
                  onChange={(e) => setResForm((p) => ({ ...p, title: e.target.value }))}
                />
                <TextField
                  fullWidth
                  size="small"
                  label="Subtítulo (Autor, Fabricante o Norma)"
                  value={resForm.subtitle}
                  onChange={(e) => setResForm((p) => ({ ...p, subtitle: e.target.value }))}
                />

                <Grid container spacing={1.5}>
                  <Grid item xs={12} sm={4}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Tipo de Recurso</InputLabel>
                      <Select
                        label="Tipo de Recurso"
                        value={resForm.resourceType}
                        onChange={(e) => setResForm((p) => ({ ...p, resourceType: e.target.value }))}
                      >
                        {RESOURCE_TYPES.map((t) => (
                          <MenuItem key={t.value} value={t.value}>
                            {t.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Nivel Pedagógico</InputLabel>
                      <Select
                        label="Nivel Pedagógico"
                        value={resForm.pedagogyTier}
                        onChange={(e) => setResForm((p) => ({ ...p, pedagogyTier: e.target.value }))}
                      >
                        <MenuItem value="ALL">Todos los niveles</MenuItem>
                        <MenuItem value="EXPLORER">Explorador (8–12)</MenuItem>
                        <MenuItem value="MAKER">Maker (13–17)</MenuItem>
                        <MenuItem value="ENGINEER">Ingeniero (18+)</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      size="small"
                      type="color"
                      label="Color de Lomo"
                      value={resForm.spineColor}
                      onChange={(e) => setResForm((p) => ({ ...p, spineColor: e.target.value }))}
                    />
                  </Grid>
                </Grid>

                <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                  {SPINE_PALETTE.map((col) => (
                    <Box
                      key={col}
                      onClick={() => setResForm((p) => ({ ...p, spineColor: col }))}
                      sx={{
                        width: 22,
                        height: 22,
                        borderRadius: '50%',
                        backgroundColor: col,
                        cursor: 'pointer',
                        border: resForm.spineColor === col ? '2.5px solid #FFFFFF' : '1px solid rgba(255,255,255,0.25)',
                      }}
                    />
                  ))}
                </Box>

                <TextField
                  fullWidth
                  size="small"
                  required
                  label="URL HTTPS Oficial (YouTube, PDF, Datasheet o Web)"
                  placeholder="https://..."
                  value={resForm.url}
                  onChange={(e) => setResForm((p) => ({ ...p, url: e.target.value }))}
                />
                <TextField
                  fullWidth
                  size="small"
                  required
                  multiline
                  rows={2}
                  label="Resumen Técnico"
                  value={resForm.summary}
                  onChange={(e) => setResForm((p) => ({ ...p, summary: e.target.value }))}
                />
                <TextField
                  fullWidth
                  size="small"
                  label="Etiquetas separadas por coma (para búsqueda instantánea)"
                  placeholder="esp32, pwm, datasheet, tutorial"
                  value={resForm.tags}
                  onChange={(e) => setResForm((p) => ({ ...p, tags: e.target.value }))}
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={resForm.featured}
                      onChange={(_, c) => setResForm((p) => ({ ...p, featured: c }))}
                    />
                  }
                  label="Destacar recurso en portada de biblioteca"
                />

                <Divider sx={{ my: 0.5 }} />

                {/* CONSTRUCTOR DE ÍNDICE VIRTUAL (TEMAS Y URLs) */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      <FormatListNumberedRoundedIcon color="primary" fontSize="small" />
                      <Typography variant="subtitle2" fontWeight={900}>
                        Índice Virtual del Libro (Temas y URLs · {resChapters.length})
                      </Typography>
                    </Box>
                    <Button
                      size="small"
                      variant="outlined"
                      color="primary"
                      startIcon={<AddRoundedIcon />}
                      onClick={handleAddChapterRow}
                    >
                      + Agregar Tema al Índice
                    </Button>
                  </Box>

                  {resChapters.length === 0 ? (
                    <Typography variant="caption" color="text.secondary">
                      Aún no hay temas personalizados. Agrega capítulos para construir el índice virtual multi-URL de este libro.
                    </Typography>
                  ) : (
                    resChapters.map((ch, idx) => (
                      <Paper
                        key={ch.id}
                        variant="outlined"
                        sx={{
                          p: 1.5,
                          borderRadius: 2.5,
                          borderColor: ch.createdBy === 'USER' ? 'rgba(255,0,229,0.45)' : 'divider',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 1.25,
                        }}
                      >
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <Chip
                              size="small"
                              label={`#${String(idx + 1).padStart(2, '0')}`}
                              color="primary"
                              sx={{ fontWeight: 900, height: 22 }}
                            />
                            <Chip
                              size="small"
                              variant="outlined"
                              color={ch.createdBy === 'USER' ? 'secondary' : 'default'}
                              label={ch.createdBy === 'USER' ? 'Aporte Usuario' : 'Admin'}
                              sx={{ height: 22, fontSize: '0.68rem' }}
                            />
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center' }}>
                            <Tooltip title="Subir">
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveChapterRow(idx, -1)}
                                >
                                  <ArrowUpwardRoundedIcon fontSize="small" />
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Tooltip title="Bajar">
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={idx === resChapters.length - 1}
                                  onClick={() => handleMoveChapterRow(idx, 1)}
                                >
                                  <ArrowDownwardRoundedIcon fontSize="small" />
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Tooltip title="Eliminar tema">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleRemoveChapterRow(idx)}
                              >
                                <DeleteOutlineRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </Box>
                        </Box>

                        <Grid container spacing={1.25}>
                          <Grid item xs={12} sm={6}>
                            <TextField
                              fullWidth
                              size="small"
                              label="Apartado / Sección (opcional)"
                              placeholder="ej. Amplificadores de Audio DIY"
                              value={ch.section || ''}
                              onChange={(e) =>
                                handleUpdateChapterRow(idx, { section: e.target.value })
                              }
                            />
                          </Grid>
                          <Grid item xs={12} sm={6}>
                            <TextField
                              fullWidth
                              size="small"
                              label="Clasificación por Potencia (opcional)"
                              placeholder="ej. 30 W – 300 W RMS · Media / Alta"
                              value={ch.powerRating || ''}
                              onChange={(e) =>
                                handleUpdateChapterRow(idx, { powerRating: e.target.value })
                              }
                            />
                          </Grid>
                          <Grid item xs={12} sm={7}>
                            <TextField
                              fullWidth
                              size="small"
                              label="Título del Tema"
                              value={ch.title}
                              onChange={(e) =>
                                handleUpdateChapterRow(idx, { title: e.target.value })
                              }
                            />
                          </Grid>
                          <Grid item xs={12} sm={5}>
                            <FormControl fullWidth size="small">
                              <InputLabel>Tipo</InputLabel>
                              <Select
                                label="Tipo"
                                value={ch.resourceType}
                                onChange={(e) =>
                                  handleUpdateChapterRow(idx, { resourceType: e.target.value })
                                }
                              >
                                <MenuItem value="WEB_TOOL">🌐 Web</MenuItem>
                                <MenuItem value="YOUTUBE">🎬 YouTube</MenuItem>
                                <MenuItem value="PDF_GUIDE">📘 Guía / PDF</MenuItem>
                                <MenuItem value="DATASHEET">📄 Datasheet</MenuItem>
                                <MenuItem value="SIMULATOR">🔬 Simulador</MenuItem>
                              </Select>
                            </FormControl>
                          </Grid>
                          <Grid item xs={12}>
                            <TextField
                              fullWidth
                              size="small"
                              label="Dirección Link-URL (https://...)"
                              value={ch.url}
                              onChange={(e) =>
                                handleUpdateChapterRow(idx, { url: e.target.value })
                              }
                            />
                          </Grid>
                          <Grid item xs={12}>
                            <TextField
                              fullWidth
                              size="small"
                              label="Nota técnica (opcional)"
                              value={ch.note || ''}
                              onChange={(e) =>
                                handleUpdateChapterRow(idx, { note: e.target.value })
                              }
                            />
                          </Grid>
                        </Grid>
                      </Paper>
                    ))
                  )}
                </Box>
              </Grid>

              {/* Vista Previa en Vivo del Lomo del Libro */}
              <Grid item xs={12} md={3} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
                <Typography variant="caption" fontWeight={800} color="primary">
                  Vista Previa del Lomo
                </Typography>
                <Box
                  sx={{
                    width: 68,
                    height: 220,
                    borderRadius: '8px 8px 3px 3px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    py: 1.5,
                    px: 0.75,
                    background: `linear-gradient(90deg, ${resForm.spineColor}CC 0%, ${resForm.spineColor} 40%, ${resForm.spineColor}B8 100%)`,
                    boxShadow: `0 12px 24px rgba(0,0,0,0.45), 0 0 18px ${resForm.spineColor}66`,
                    border: '1px solid rgba(255,255,255,0.35)',
                  }}
                >
                  <Box sx={{ width: '80%', height: 3, borderRadius: 1, backgroundColor: 'rgba(2,18,21,0.4)' }} />
                  <Typography
                    sx={{
                      writingMode: 'vertical-rl',
                      transform: 'rotate(180deg)',
                      color: '#021619',
                      fontWeight: 900,
                      fontSize: '0.75rem',
                      maxHeight: 150,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {resForm.title || 'Título del Libro'}
                  </Typography>
                  <Box
                    sx={{
                      px: 0.6,
                      py: 0.15,
                      borderRadius: 1,
                      backgroundColor: 'rgba(2,18,21,0.75)',
                      color: '#F0FDFB',
                      fontSize: '0.6rem',
                      fontWeight: 900,
                    }}
                  >
                    MAGIA
                  </Box>
                </Box>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => setResDialogOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" color="secondary" disabled={saving} startIcon={<SaveRoundedIcon />}>
              {saving ? 'Guardando...' : 'Guardar en Biblioteca'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
};
