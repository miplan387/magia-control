import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AppBar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import ViewColumnRoundedIcon from '@mui/icons-material/ViewColumnRounded';
import ViewModuleRoundedIcon from '@mui/icons-material/ViewModuleRounded';
import PlayCircleFilledRoundedIcon from '@mui/icons-material/PlayCircleFilledRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import AddCircleOutlineRoundedIcon from '@mui/icons-material/AddCircleOutlineRounded';
import FormatListNumberedRoundedIcon from '@mui/icons-material/FormatListNumberedRounded';
import LinkRoundedIcon from '@mui/icons-material/LinkRounded';
import { useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { PcbBackground } from '../components/PcbBackground';
import { LibraryBooksIcon } from '../components/LibraryBooksButton';
import { useThemeContext } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { libraryApi, systemSettingsApi } from '../lib/api';
import type { LibraryCategoryItem, LibraryChapterItem, LibraryResourceItem } from '../lib/api';
import {
  extractYouTubeVideoId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
  isSafeHttpsUrl,
} from '../lib/mediaHelpers';

const DEFAULT_DATASHEET_SEARCH_TEMPLATE =
  'https://www.alldatasheet.com/view.jsp?Searchword={QUERY}';
const DATASHEET_QUICK_PARTS = ['NE555', 'IRFZ44N', 'ST62T10', 'ESP32-S3', 'LM358', 'TDA7294'];

const DATASHEET_FAMILIES: Array<{ label: string; color: string; parts: string[] }> = [
  {
    label: 'Temporizadores / Op-Amps',
    color: '#38BDF8',
    parts: ['NE555', 'LM358', 'TL072'],
  },
  {
    label: 'Potencia / Audio',
    color: '#F59E0B',
    parts: ['IRFZ44N', '2SC5200', 'TDA7294'],
  },
  {
    label: 'Microcontroladores',
    color: '#00F5D4',
    parts: ['ESP32-S3', 'STM32F103C8T6', 'ATmega328P', 'ST62T10'],
  },
  {
    label: 'Sensores',
    color: '#FF00E5',
    parts: ['MAX30102', 'MPU6050', 'HC-SR04'],
  },
];

const QUICK_SEARCH_TERMS = ['555', 'ESP32', 'TTL', 'osciloscopio', 'PLC', 'válvula', 'tutorial', 'LoRa', 'ECG'];

const RESOURCE_TYPE_BADGE: Record<string, { icon: string; label: string }> = {
  TUTORIAL: { icon: '🎓', label: 'Tutorial' },
  YOUTUBE: { icon: '🎬', label: 'Video' },
  DATASHEET: { icon: '📄', label: 'Datasheet' },
  PDF_GUIDE: { icon: '📘', label: 'Guía' },
  WEB_TOOL: { icon: '🌐', label: 'Web' },
  SIMULATOR: { icon: '🔬', label: 'Simulador' },
};

const TIER_LABELS: Record<string, string> = {
  ALL: 'Todos',
  EXPLORER: 'Explorador',
  MAKER: 'Maker',
  ENGINEER: 'Ingeniero',
};

function normalizeStr(s: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export const LibraryPage: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { toggleTheme } = useThemeContext();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<LibraryCategoryItem[]>([]);
  const [allResources, setAllResources] = useState<LibraryResourceItem[]>([]);

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSubtopic, setSelectedSubtopic] = useState<string>('all');
  const [selectedTier, setSelectedTier] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'shelves' | 'cards'>('shelves');

  // Modal "Página de Libro Abierto con Índice Virtual"
  const [openBook, setOpenBook] = useState<LibraryResourceItem | null>(null);
  const [bookVideoPlaying, setBookVideoPlaying] = useState(false);
  const [activeChapterVideoId, setActiveChapterVideoId] = useState<string | null>(null);
  const [activeChapterVideoTitle, setActiveChapterVideoTitle] = useState<string>('');
  const [chapterQuery, setChapterQuery] = useState('');
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualType, setManualType] = useState('WEB_TOOL');
  const [manualUrl, setManualUrl] = useState('');
  const [manualNote, setManualNote] = useState('');
  const [creatingChapter, setCreatingChapter] = useState(false);
  const [chapterError, setChapterError] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState('');

  // Buscador inteligente de componentes y módulos (categoría Datasheets)
  const [datasheetUrlTemplate, setDatasheetUrlTemplate] = useState(
    DEFAULT_DATASHEET_SEARCH_TEMPLATE,
  );
  const [datasheetCategorySlug, setDatasheetCategorySlug] = useState('datasheets');
  const [datasheetQuery, setDatasheetQuery] = useState('');
  const [datasheetError, setDatasheetError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      libraryApi.getLibrary(),
      systemSettingsApi.getPublic().catch(() => null),
    ])
      .then(([res, pubSettings]) => {
        setCategories(res.categories);
        setAllResources(res.resources);
        const tpl = pubSettings?.values?.['library.datasheetSearchUrlTemplate'];
        if (typeof tpl === 'string' && tpl.trim().startsWith('https://')) {
          setDatasheetUrlTemplate(tpl.trim());
        }
        const catSlug = pubSettings?.values?.['library.datasheetSearchCategorySlug'];
        if (typeof catSlug === 'string' && catSlug.trim()) {
          setDatasheetCategorySlug(catSlug.trim().toLowerCase());
        }
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'No se pudo cargar la Biblioteca Virtual.');
      })
      .finally(() => setLoading(false));
  }, []);

  // Subtemas disponibles para la categoría activa
  const availableSubtopics = useMemo(() => {
    const scope =
      selectedCategory === 'all'
        ? allResources
        : allResources.filter((r) => r.categorySlug === selectedCategory);
    const set = new Set<string>();
    scope.forEach((r) => {
      if (r.subtopic && r.subtopic.trim()) set.add(r.subtopic.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [allResources, selectedCategory]);

  // Filtrado instantáneo en cliente (0 latencia)
  const filteredResources = useMemo(() => {
    const qNorm = normalizeStr(query.trim());
    return allResources.filter((r) => {
      if (selectedCategory !== 'all' && r.categorySlug !== selectedCategory) return false;
      if (selectedSubtopic !== 'all' && normalizeStr(r.subtopic || '') !== normalizeStr(selectedSubtopic)) {
        return false;
      }
      if (selectedTier !== 'ALL' && r.pedagogyTier !== 'ALL' && r.pedagogyTier !== selectedTier) {
        return false;
      }
      if (qNorm) {
        const chaptersHay = Array.isArray(r.chapters)
          ? r.chapters
              .map((c) => `${c.title || ''} ${c.section || ''} ${c.powerRating || ''} ${c.note || ''}`)
              .join(' ')
          : '';
        const hay = normalizeStr(
          `${r.title} ${r.subtitle || ''} ${r.summary} ${r.tags} ${r.subtopic || ''} ${r.categoryName} ${chaptersHay}`,
        );
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });
  }, [allResources, query, selectedCategory, selectedSubtopic, selectedTier]);

  // Agrupación de estantes: por subtema si hay categoría específica seleccionada, o por categoría si es "all"
  const shelves = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; title: string; subtitle?: string; color: string; items: LibraryResourceItem[] }
    >();

    if (selectedCategory !== 'all') {
      const cat = categories.find((c) => c.slug === selectedCategory);
      filteredResources.forEach((r) => {
        const sub = r.subtopic?.trim() || 'Colección General';
        if (!groups.has(sub)) {
          groups.set(sub, {
            key: sub,
            title: sub,
            subtitle: cat?.name,
            color: cat?.defaultColor || '#00F5D4',
            items: [],
          });
        }
        groups.get(sub)!.items.push(r);
      });
    } else {
      const catOrder = new Map(categories.map((c, idx) => [c.slug, { c, idx }]));
      filteredResources.forEach((r) => {
        const meta = catOrder.get(r.categorySlug);
        const key = r.categorySlug;
        if (!groups.has(key)) {
          groups.set(key, {
            key,
            title: meta?.c.name || r.categoryName,
            subtitle: meta?.c.description || undefined,
            color: meta?.c.defaultColor || '#00F5D4',
            items: [],
          });
        }
        groups.get(key)!.items.push(r);
      });
      return Array.from(groups.values()).sort(
        (a, b) => (catOrder.get(a.key)?.idx ?? 99) - (catOrder.get(b.key)?.idx ?? 99),
      );
    }

    return Array.from(groups.values());
  }, [filteredResources, selectedCategory, categories]);

  const handleOpenBook = (book: LibraryResourceItem) => {
    setBookVideoPlaying(false);
    setActiveChapterVideoId(null);
    setActiveChapterVideoTitle('');
    setChapterQuery('');
    setShowManualForm(false);
    setManualTitle('');
    setManualType('WEB_TOOL');
    setManualUrl('');
    setManualNote('');
    setChapterError(null);
    setDatasheetQuery('');
    setDatasheetError(null);
    setOpenBook(book);
  };

  const buildSafeDatasheetUrl = (rawPart: string, templateOverride?: string): string | null => {
    // Sanitización estricta: solo caracteres alfanuméricos, espacios, guiones, puntos, barras y +
    const sanitized = rawPart
      .replace(/[^a-zA-Z0-9\s\-_./+]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
    if (!sanitized) return null;

    const encoded = encodeURIComponent(sanitized);
    const tpl = (templateOverride || datasheetUrlTemplate || DEFAULT_DATASHEET_SEARCH_TEMPLATE).trim();
    const candidate = tpl.includes('{QUERY}')
      ? tpl.replace(/\{QUERY\}/g, encoded)
      : `${tpl}${encoded}`;

    return isSafeHttpsUrl(candidate) ? candidate : null;
  };

  const handleOpenDatasheetSearch = (rawPart?: string, templateOverride?: string) => {
    const term = (rawPart !== undefined ? rawPart : datasheetQuery).trim();
    if (!term) {
      setDatasheetError('Escribe la matrícula del componente o módulo (ej. NE555, ST62T10, IRFZ44N).');
      return;
    }
    const targetUrl = buildSafeDatasheetUrl(term, templateOverride);
    if (!targetUrl) {
      setDatasheetError('Matrícula o plantilla URL inválida. Usa solo caracteres alfanuméricos y guiones.');
      return;
    }
    setDatasheetError(null);
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  };

  const syncUpdatedBookChapters = (updatedBook: LibraryResourceItem) => {
    setOpenBook((prev) =>
      prev && prev.id === updatedBook.id ? { ...prev, chapters: updatedBook.chapters || [] } : prev,
    );
    setAllResources((prev) =>
      prev.map((item) =>
        item.id === updatedBook.id ? { ...item, chapters: updatedBook.chapters || [] } : item,
      ),
    );
  };

  const handleAutoCreateChapter = async (topicTitle: string) => {
    if (!openBook || !topicTitle.trim()) return;
    setCreatingChapter(true);
    setChapterError(null);
    try {
      const res = await libraryApi.addChapter(openBook.id, {
        title: topicTitle.trim(),
        autoGenerate: true,
      });
      syncUpdatedBookChapters(res.resource);
      setChapterQuery('');
      setShowManualForm(false);
      setSnackbar(`Tema "${res.chapter.title}" creado con URL verificada en el índice.`);
    } catch (err: unknown) {
      setChapterError(
        err instanceof Error ? err.message : 'No se pudo generar automáticamente el tema.',
      );
    } finally {
      setCreatingChapter(false);
    }
  };

  const handleManualCreateChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!openBook) return;
    const finalTitle = (manualTitle || chapterQuery).trim();
    if (!finalTitle || !manualUrl.trim()) return;
    setCreatingChapter(true);
    setChapterError(null);
    try {
      const res = await libraryApi.addChapter(openBook.id, {
        title: finalTitle,
        resourceType: manualType,
        url: manualUrl.trim(),
        note: manualNote.trim() || undefined,
        autoGenerate: false,
      });
      syncUpdatedBookChapters(res.resource);
      setChapterQuery('');
      setManualTitle('');
      setManualUrl('');
      setManualNote('');
      setShowManualForm(false);
      setSnackbar(`Tema "${res.chapter.title}" guardado en el Índice Virtual.`);
    } catch (err: unknown) {
      setChapterError(
        err instanceof Error ? err.message : 'URL inválida o error al guardar el tema.',
      );
    } finally {
      setCreatingChapter(false);
    }
  };

  const openBookChapters: LibraryChapterItem[] = useMemo(() => {
    if (!openBook) return [];
    if (Array.isArray(openBook.chapters) && openBook.chapters.length > 0) {
      return openBook.chapters;
    }
    return [
      {
        id: `${openBook.id}-main`,
        title: `Recurso Principal · ${openBook.title}`,
        resourceType:
          openBook.resourceType === 'TUTORIAL' ? 'WEB_TOOL' : openBook.resourceType,
        url: openBook.url,
        note: openBook.subtitle || undefined,
        createdBy: 'ADMIN',
      },
    ];
  }, [openBook]);

  const filteredBookChapters = useMemo(() => {
    const q = normalizeStr(chapterQuery.trim());
    if (!q) return openBookChapters;
    return openBookChapters.filter((ch) =>
      normalizeStr(
        `${ch.title} ${ch.section || ''} ${ch.powerRating || ''} ${ch.note || ''} ${ch.resourceType}`,
      ).includes(q),
    );
  }, [openBookChapters, chapterQuery]);

  // Agrupación visual por apartados (`section`) manteniendo orden de aparición
  const groupedBookChapters = useMemo(() => {
    const groups: Array<{ section: string | null; items: Array<{ chapter: LibraryChapterItem; globalIdx: number }> }> = [];
    const bySection = new Map<string, number>();

    filteredBookChapters.forEach((ch, idx) => {
      const sec = ch.section?.trim() || null;
      const mapKey = sec ?? '__default__';
      if (!bySection.has(mapKey)) {
        bySection.set(mapKey, groups.length);
        groups.push({ section: sec, items: [] });
      }
      groups[bySection.get(mapKey)!].items.push({ chapter: ch, globalIdx: idx });
    });

    return groups;
  }, [filteredBookChapters]);

  const handleAskMagia = (book: LibraryResourceItem) => {
    sessionStorage.setItem(
      'magia_active_context',
      JSON.stringify({
        source: 'library',
        bookTitle: book.title,
        category: book.categoryName,
        subtopic: book.subtopic || undefined,
        summary: book.summary,
      }),
    );
    setOpenBook(null);
    navigate(isAuthenticated ? '/chat-ia' : '/login');
  };

  const handleAskMagiaDatasheet = (rawPart?: string) => {
    const cleanPart = (rawPart || datasheetQuery || 'NE555')
      .replace(/[^a-zA-Z0-9\s\-_./+]/g, '')
      .trim();
    sessionStorage.setItem(
      'magia_active_context',
      JSON.stringify({
        source: 'datasheets',
        component: cleanPart || 'componente electrónico',
        prompt: `Explícame el pinout, voltajes absolutos, circuito típico de aplicación y equivalencias comerciales del componente o módulo "${cleanPart || 'NE555'}".`,
      }),
    );
    navigate(isAuthenticated ? '/chat-ia' : '/login');
  };

  const isDatasheetModeActive =
    selectedCategory.toLowerCase() === datasheetCategorySlug.toLowerCase();

  const openBookVideoId = openBook
    ? openBook.youtubeVideoId || extractYouTubeVideoId(openBook.url)
    : null;

  return (
    <Box sx={{ minHeight: '100vh', position: 'relative', backgroundColor: 'transparent' }}>
      <PcbBackground height={740} />

      {/* AppBar Superior */}
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          backgroundColor: isDark ? 'rgba(3, 30, 31, 0.82)' : 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(14px)',
          borderBottom: '1px solid',
          borderColor: 'divider',
          color: 'text.primary',
        }}
      >
        <Container maxWidth="xl">
          <Toolbar disableGutters sx={{ justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap', py: 0.75 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
                <Logo size="small" />
              </Box>
              <Button size="small" variant="outlined" startIcon={<HomeRoundedIcon />} onClick={() => navigate('/')}>
                Inicio
              </Button>
              <Button size="small" variant="outlined" color="secondary" startIcon={<SchoolRoundedIcon />} onClick={() => navigate('/cursos')}>
                Cursos
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="primary"
                startIcon={<MemoryRoundedIcon />}
                onClick={() => navigate('/dashboard')}
                sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
              >
                Proyectos
              </Button>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Chip
                icon={<LibraryBooksIcon width={24} height={14} />}
                label={`${allResources.length} Libros · ${categories.length} Categorías`}
                size="small"
                variant="outlined"
                sx={{ fontWeight: 800, borderColor: '#00F5D4', px: 0.5 }}
              />
              <Tooltip title="Cambiar tema">
                <IconButton size="small" onClick={toggleTheme} color="primary">
                  {isDark ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}
                </IconButton>
              </Tooltip>
            </Box>
          </Toolbar>
        </Container>
      </AppBar>

      <Container maxWidth="xl" sx={{ py: 4, position: 'relative', zIndex: 1 }}>
        {/* Hero y Buscador Instantáneo */}
        <Paper
          sx={{
            p: { xs: 2.5, md: 4 },
            mb: 3,
            borderRadius: 4,
            border: '1px solid rgba(0, 245, 212, 0.35)',
            background: isDark
              ? 'linear-gradient(135deg, rgba(6, 63, 59, 0.85) 0%, rgba(4, 34, 35, 0.88) 55%, rgba(45, 14, 72, 0.78) 100%)'
              : 'linear-gradient(135deg, #FFFFFF 0%, #CCFBF1 60%, #FAE8FF 100%)',
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 2.5 }}>
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.75 }}>
                <LibraryBooksIcon width={44} height={24} />
                <Typography variant="h4" fontWeight={900}>
                  Biblioteca Virtual Inteligente
                </Typography>
              </Box>
              <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 740 }}>
                Estantería enciclopédica de electrónica, robótica, microcontroladores, datasheets y tutoriales organizados por tema. Haz clic en cualquier lomo para abrir el libro o consultar con MagIA.
              </Typography>
            </Box>

            <ToggleButtonGroup
              size="small"
              exclusive
              value={viewMode}
              onChange={(_, v) => v && setViewMode(v)}
              color="primary"
            >
              <ToggleButton value="shelves" sx={{ px: 1.5 }}>
                <ViewColumnRoundedIcon sx={{ fontSize: 18, mr: 0.5 }} /> Estantería
              </ToggleButton>
              <ToggleButton value="cards" sx={{ px: 1.5 }}>
                <ViewModuleRoundedIcon sx={{ fontSize: 18, mr: 0.5 }} /> Tarjetas
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          {/* Barra de búsqueda + Selector de Nivel */}
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={8}>
              <TextField
                fullWidth
                placeholder='Buscar libro, componente o tutorial (ej. "555", "TTL", "osciloscopio", "PLC", "válvula", "ESP32")...'
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon color="primary" />
                    </InputAdornment>
                  ),
                  endAdornment: query ? (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setQuery('')}>
                        <CloseRoundedIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                }}
              />
            </Grid>
            <Grid item xs={12} md={4}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', justifyContent: { md: 'flex-end' } }}>
                <Typography variant="caption" fontWeight={800} color="text.secondary">
                  Nivel:
                </Typography>
                <ToggleButtonGroup
                  size="small"
                  exclusive
                  value={selectedTier}
                  onChange={(_, v) => v && setSelectedTier(v)}
                  color="secondary"
                >
                  {(['ALL', 'EXPLORER', 'MAKER', 'ENGINEER'] as const).map((tier) => (
                    <ToggleButton key={tier} value={tier} sx={{ py: 0.4, px: 1, fontSize: '0.74rem' }}>
                      {TIER_LABELS[tier]}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Box>
            </Grid>
          </Grid>

          {/* Píldoras rápidas de búsqueda */}
          <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 1.75, alignItems: 'center' }}>
            <Typography variant="caption" fontWeight={800} color="text.secondary" sx={{ mr: 0.5 }}>
              Búsquedas rápidas:
            </Typography>
            {QUICK_SEARCH_TERMS.map((term) => (
              <Chip
                key={term}
                label={term}
                size="small"
                variant={normalizeStr(query) === normalizeStr(term) ? 'filled' : 'outlined'}
                color={normalizeStr(query) === normalizeStr(term) ? 'primary' : 'default'}
                onClick={() => setQuery((cur) => (normalizeStr(cur) === normalizeStr(term) ? '' : term))}
                sx={{ fontWeight: 700, cursor: 'pointer' }}
              />
            ))}
          </Box>
        </Paper>

        {/* Navegación por las 14 Categorías */}
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            mb: 2.5,
            borderRadius: 3.5,
            borderColor: 'rgba(0, 245, 212, 0.25)',
          }}
        >
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
            <Chip
              label={`Todas las Categorías (${allResources.length})`}
              clickable
              color={selectedCategory === 'all' ? 'primary' : 'default'}
              variant={selectedCategory === 'all' ? 'filled' : 'outlined'}
              onClick={() => {
                setSelectedCategory('all');
                setSelectedSubtopic('all');
              }}
              sx={{ fontWeight: 800 }}
            />
            {categories.map((cat) => {
              const active = selectedCategory === cat.slug;
              const isDatasheetCat = cat.slug.toLowerCase() === datasheetCategorySlug.toLowerCase();
              return (
                <Chip
                  key={cat.id}
                  label={
                    isDatasheetCat
                      ? `${cat.name} (Buscador)`
                      : `${cat.name} (${cat.resourceCount ?? 0})`
                  }
                  clickable
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    setSelectedSubtopic('all');
                  }}
                  sx={{
                    fontWeight: 700,
                    borderWidth: 1.5,
                    borderStyle: 'solid',
                    borderColor: active ? cat.defaultColor : `${cat.defaultColor}55`,
                    backgroundColor: active ? `${cat.defaultColor}26` : 'transparent',
                    color: active ? 'text.primary' : 'text.secondary',
                    boxShadow: active ? `0 0 12px ${cat.defaultColor}45` : 'none',
                  }}
                />
              );
            })}
          </Box>

          {/* Píldoras secundarias de Subtema (especialmente útiles en Tutoriales) */}
          {selectedCategory !== 'all' && availableSubtopics.length > 0 && (
            <Box sx={{ mt: 2, pt: 1.75, borderTop: '1px solid', borderColor: 'divider', display: 'flex', gap: 0.75, flexWrap: 'wrap', alignItems: 'center' }}>
              <Typography variant="caption" fontWeight={900} color="primary" sx={{ mr: 0.5 }}>
                Filtrar por Tema:
              </Typography>
              <Chip
                size="small"
                label="Todos los temas"
                clickable
                color={selectedSubtopic === 'all' ? 'secondary' : 'default'}
                variant={selectedSubtopic === 'all' ? 'filled' : 'outlined'}
                onClick={() => setSelectedSubtopic('all')}
              />
              {availableSubtopics.map((sub) => (
                <Chip
                  key={sub}
                  size="small"
                  label={sub}
                  clickable
                  color={selectedSubtopic === sub ? 'secondary' : 'default'}
                  variant={selectedSubtopic === sub ? 'filled' : 'outlined'}
                  onClick={() => setSelectedSubtopic(sub)}
                  sx={{ fontWeight: 700 }}
                />
              ))}
            </Box>
          )}
        </Paper>

        {error && (
          <Alert severity="error" sx={{ mb: 3, borderRadius: 2.5 }}>
            {error}
          </Alert>
        )}

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress color="primary" />
          </Box>
        ) : isDatasheetModeActive ? (
          /* DASHBOARD BUSCADOR INTELIGENTE DE DATASHEETS Y COMPONENTES */
          <Paper
            sx={{
              p: { xs: 2.5, md: 4 },
              borderRadius: 4,
              border: '1.5px solid rgba(0, 245, 212, 0.5)',
              background: isDark
                ? 'linear-gradient(135deg, rgba(5, 42, 41, 0.88) 0%, rgba(7, 30, 52, 0.9) 55%, rgba(45, 14, 72, 0.78) 100%)'
                : 'linear-gradient(135deg, #FFFFFF 0%, #ECFEFF 55%, #FAE8FF 100%)',
              boxShadow: '0 0 32px rgba(0, 245, 212, 0.14)',
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
            }}
          >
            {/* Encabezado Técnico */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 1.5 }}>
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.75 }}>
                  <Chip
                    size="small"
                    label="Modo Buscador Especializado"
                    color="primary"
                    sx={{ fontWeight: 900 }}
                  />
                  <Chip
                    size="small"
                    variant="outlined"
                    label="Motor configurable desde /admin"
                    sx={{ fontWeight: 800, borderColor: '#00F5D4', color: isDark ? '#00F5D4' : '#0F766E' }}
                  />
                </Box>
                <Typography variant="h4" fontWeight={900}>
                  Buscador Inteligente de Datasheets y Componentes
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 780, mt: 0.5 }}>
                  Ingresa la matrícula exacta de cualquier integrado, transistor, microcontrolador o módulo electrónico para abrir su hoja de datos oficial, consultar disponibilidad o pedir pinout y equivalencias a MagIA.
                </Typography>
              </Box>
            </Box>

            {/* Buscador Principal de Matrículas y Módulos */}
            <Box
              component="form"
              onSubmit={(e) => {
                e.preventDefault();
                handleOpenDatasheetSearch();
              }}
              sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}
            >
              <TextField
                sx={{ flex: 1, minWidth: 260 }}
                placeholder="Escribe la matrícula del componente o módulo (ej. NE555, IRFZ44N, ST62T10, ESP32-S3, LM358, TDA7294)..."
                value={datasheetQuery}
                onChange={(e) => {
                  setDatasheetQuery(e.target.value);
                  if (datasheetError) setDatasheetError(null);
                }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon color="primary" />
                    </InputAdornment>
                  ),
                  endAdornment: datasheetQuery ? (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setDatasheetQuery('')}>
                        <CloseRoundedIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                }}
              />
              <Button
                type="submit"
                variant="contained"
                color="primary"
                size="large"
                endIcon={<OpenInNewRoundedIcon />}
                sx={{ fontWeight: 900, px: 3, whiteSpace: 'nowrap' }}
              >
                Buscar Hoja de Datos (URL)
              </Button>
            </Box>

            {datasheetError && (
              <Alert severity="warning" onClose={() => setDatasheetError(null)} sx={{ borderRadius: 2.5 }}>
                {datasheetError}
              </Alert>
            )}

            {/* Fuentes Técnicas Complementarias (1 Clic sobre la matrícula escrita) */}
            <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', alignItems: 'center' }}>
              <Typography variant="caption" fontWeight={900} color="text.secondary">
                Fuentes complementarias:
              </Typography>
              <Button
                size="small"
                variant="outlined"
                color="primary"
                endIcon={<OpenInNewRoundedIcon sx={{ fontSize: 15 }} />}
                onClick={() =>
                  handleOpenDatasheetSearch(
                    datasheetQuery || 'NE555',
                    'https://octopart.com/search?q={QUERY}',
                  )
                }
              >
                Octopart
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="info"
                endIcon={<OpenInNewRoundedIcon sx={{ fontSize: 15 }} />}
                onClick={() =>
                  handleOpenDatasheetSearch(
                    datasheetQuery || 'NE555',
                    'https://www.digikey.com/en/products/result?keywords={QUERY}',
                  )
                }
              >
                DigiKey
              </Button>
              <Button
                size="small"
                variant="contained"
                color="secondary"
                startIcon={<AutoAwesomeRoundedIcon />}
                onClick={() => handleAskMagiaDatasheet()}
              >
                Consultar Pinout y Equivalencias con MagIA
              </Button>
            </Box>

            <Divider />

            {/* Accesos Rápidos por Familias */}
            <Box>
              <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 1.5 }}>
                Accesos Rápidos por Familias de Componentes
              </Typography>
              <Grid container spacing={2}>
                {DATASHEET_FAMILIES.map((family) => (
                  <Grid item xs={12} sm={6} md={3} key={family.label}>
                    <Paper
                      variant="outlined"
                      sx={{
                        p: 2,
                        height: '100%',
                        borderRadius: 3,
                        borderColor: `${family.color}55`,
                        borderTop: `3px solid ${family.color}`,
                        backgroundColor: isDark ? 'rgba(2, 18, 21, 0.55)' : 'rgba(255,255,255,0.75)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1.25,
                      }}
                    >
                      <Typography variant="caption" fontWeight={900} sx={{ color: family.color }}>
                        {family.label}
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                        {family.parts.map((part) => (
                          <Chip
                            key={part}
                            size="small"
                            label={part}
                            clickable
                            onClick={() => {
                              setDatasheetQuery(part);
                              handleOpenDatasheetSearch(part);
                            }}
                            sx={{
                              fontWeight: 800,
                              borderColor: `${family.color}77`,
                              '&:hover': {
                                backgroundColor: `${family.color}28`,
                                borderColor: family.color,
                              },
                            }}
                            variant="outlined"
                          />
                        ))}
                      </Box>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </Box>
          </Paper>
        ) : filteredResources.length === 0 ? (
          <Paper sx={{ p: 5, textAlign: 'center', borderRadius: 4, border: '1px dashed', borderColor: 'divider' }}>
            <MenuBookRoundedIcon sx={{ fontSize: 56, color: 'text.secondary', mb: 1 }} />
            <Typography variant="h6" fontWeight={800}>
              No se encontraron libros con esos filtros
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Prueba limpiar la búsqueda o seleccionar otra categoría.
            </Typography>
            <Button
              variant="outlined"
              onClick={() => {
                setQuery('');
                setSelectedCategory('all');
                setSelectedSubtopic('all');
                setSelectedTier('ALL');
              }}
            >
              Ver toda la Biblioteca
            </Button>
          </Paper>
        ) : viewMode === 'shelves' ? (
          /* VISTA ESTANTERÍA GRÁFICA DE LOMOS DE LIBROS COLORIDOS */
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3.5 }}>
            {/* Banner de acceso directo al Buscador Inteligente de Datasheets en vista Todas las Categorías */}
            {selectedCategory === 'all' && !query.trim() && (
              <Paper
                sx={{
                  p: { xs: 2, md: 2.75 },
                  borderRadius: 3.5,
                  border: '1.5px solid rgba(56, 189, 248, 0.55)',
                  background: isDark
                    ? 'linear-gradient(90deg, rgba(7, 38, 58, 0.85) 0%, rgba(5, 42, 41, 0.85) 60%, rgba(45, 14, 72, 0.72) 100%)'
                    : 'linear-gradient(90deg, #ECFEFF 0%, #F0FDFA 65%, #FAE8FF 100%)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 2,
                }}
              >
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5, flexWrap: 'wrap' }}>
                    <Typography variant="h6" fontWeight={900}>
                      📄 Datasheets — Buscador Inteligente de Componentes y Módulos
                    </Typography>
                    <Chip size="small" label="AllDatasheet · Octopart · DigiKey · MagIA" color="primary" variant="outlined" sx={{ fontWeight: 800 }} />
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    Busca hojas de datos, pinouts y equivalencias al instante por matrícula (NE555, IRFZ44N, ST62T10, ESP32-S3, TDA7294...).
                  </Typography>
                </Box>
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<SearchRoundedIcon />}
                  onClick={() => {
                    setSelectedCategory(datasheetCategorySlug);
                    setSelectedSubtopic('all');
                  }}
                >
                  Abrir Buscador de Datasheets
                </Button>
              </Paper>
            )}

            {shelves.map((shelf) => (
              <Paper
                key={shelf.key}
                sx={{
                  p: { xs: 2, md: 3 },
                  borderRadius: 4,
                  border: '1px solid',
                  borderColor: `${shelf.color}44`,
                  background: isDark
                    ? 'linear-gradient(180deg, rgba(5, 42, 41, 0.78) 0%, rgba(2, 22, 24, 0.88) 100%)'
                    : 'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(240,253,250,0.95) 100%)',
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
                  <Box>
                    <Typography variant="h6" fontWeight={900} sx={{ color: isDark ? '#F0FDFB' : '#042F2E' }}>
                      {shelf.title}
                    </Typography>
                    {shelf.subtitle && (
                      <Typography variant="caption" color="text.secondary">
                        {shelf.subtitle}
                      </Typography>
                    )}
                  </Box>
                  <Chip
                    size="small"
                    label={`${shelf.items.length} ${shelf.items.length === 1 ? 'título' : 'títulos'}`}
                    sx={{ fontWeight: 800, borderColor: shelf.color, color: shelf.color }}
                    variant="outlined"
                  />
                </Box>

                {/* Fila de lomos de libros físicos */}
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: 1.5,
                    overflowX: 'auto',
                    pt: 2,
                    pb: 1,
                    px: 1,
                  }}
                >
                  {shelf.items.map((book, idx) => {
                    const badge = RESOURCE_TYPE_BADGE[book.resourceType] || RESOURCE_TYPE_BADGE.PDF_GUIDE;
                    const spineHeight = 205 + ((idx * 17) % 36);
                    return (
                      <Tooltip
                        key={book.id}
                        title={`${book.title} — ${book.subtitle || badge.label} (clic para abrir)`}
                        placement="top"
                      >
                        <Box
                          role="button"
                          tabIndex={0}
                          onClick={() => handleOpenBook(book)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleOpenBook(book);
                            }
                          }}
                          sx={{
                            width: { xs: 56, sm: 64 },
                            height: spineHeight,
                            flexShrink: 0,
                            borderRadius: '8px 8px 3px 3px',
                            cursor: 'pointer',
                            position: 'relative',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            py: 1.25,
                            px: 0.75,
                            background: `linear-gradient(90deg, ${book.spineColor}CC 0%, ${book.spineColor} 38%, ${book.spineColor}B8 100%)`,
                            boxShadow: isDark
                              ? 'inset 3px 0 6px rgba(255,255,255,0.28), inset -4px 0 8px rgba(0,0,0,0.45), 0 8px 18px rgba(0,0,0,0.45)'
                              : 'inset 3px 0 6px rgba(255,255,255,0.35), inset -4px 0 8px rgba(0,0,0,0.28), 0 6px 14px rgba(0,0,0,0.2)',
                            border: '1px solid rgba(255,255,255,0.28)',
                            transition: 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease',
                            willChange: 'transform',
                            '&:hover': {
                              transform: 'translateY(-14px) scale(1.04)',
                              boxShadow: `0 14px 28px rgba(0,0,0,0.55), 0 0 22px ${book.spineColor}99`,
                              zIndex: 3,
                            },
                          }}
                        >
                          {/* Banda decorativa superior del lomo */}
                          <Box sx={{ width: '82%', height: 3, borderRadius: 1, backgroundColor: 'rgba(2,18,21,0.38)' }} />
                          <Typography sx={{ fontSize: '0.95rem', lineHeight: 1 }} aria-hidden="true">
                            {badge.icon}
                          </Typography>

                          {/* Título vertical del lomo */}
                          <Typography
                            sx={{
                              writingMode: 'vertical-rl',
                              transform: 'rotate(180deg)',
                              color: '#021619',
                              fontWeight: 900,
                              fontSize: '0.73rem',
                              lineHeight: 1.15,
                              maxHeight: spineHeight - 82,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              letterSpacing: '0.02em',
                              userSelect: 'none',
                            }}
                          >
                            {book.title}
                          </Typography>

                          {/* Banda inferior con número de volumen */}
                          <Box
                            sx={{
                              px: 0.6,
                              py: 0.15,
                              borderRadius: 1,
                              backgroundColor: 'rgba(2,18,21,0.72)',
                              color: '#F0FDFB',
                              fontSize: '0.58rem',
                              fontWeight: 900,
                            }}
                          >
                            V.{idx + 1}
                          </Box>
                        </Box>
                      </Tooltip>
                    );
                  })}
                </Box>

                {/* Tabla / Repisa inferior del estante con brillo neón */}
                <Box
                  sx={{
                    height: 12,
                    borderRadius: 2,
                    mt: -0.25,
                    background: isDark
                      ? `linear-gradient(90deg, rgba(2,18,21,0.95) 0%, ${shelf.color}55 50%, rgba(2,18,21,0.95) 100%)`
                      : `linear-gradient(90deg, #CBD5E1 0%, ${shelf.color}66 50%, #CBD5E1 100%)`,
                    borderTop: `2px solid ${shelf.color}99`,
                    boxShadow: `0 6px 18px rgba(0,0,0,0.35)`,
                  }}
                />
              </Paper>
            ))}
          </Box>
        ) : (
          /* VISTA TARJETAS / LISTA */
          <Grid container spacing={2.5}>
            {filteredResources.map((book) => {
              const badge = RESOURCE_TYPE_BADGE[book.resourceType] || RESOURCE_TYPE_BADGE.PDF_GUIDE;
              return (
                <Grid item xs={12} sm={6} md={4} key={book.id}>
                  <Card
                    onClick={() => handleOpenBook(book)}
                    sx={{
                      height: '100%',
                      borderRadius: 3.5,
                      cursor: 'pointer',
                      border: '1px solid',
                      borderColor: `${book.spineColor}55`,
                      borderLeft: `6px solid ${book.spineColor}`,
                      transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                      '&:hover': {
                        transform: 'translateY(-4px)',
                        boxShadow: `0 10px 24px ${book.spineColor}33`,
                      },
                    }}
                  >
                    <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
                        <Chip size="small" label={`${badge.icon} ${badge.label}`} sx={{ fontWeight: 800 }} />
                        <Chip
                          size="small"
                          variant="outlined"
                          label={TIER_LABELS[book.pedagogyTier] || book.pedagogyTier}
                        />
                      </Box>
                      <Typography variant="subtitle1" fontWeight={900}>
                        {book.title}
                      </Typography>
                      <Typography variant="caption" color="primary" fontWeight={700}>
                        {book.categoryName}
                        {book.subtopic ? ` · ${book.subtopic}` : ''}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {book.summary}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        )}
      </Container>

      {/* MODAL "PÁGINA DE LIBRO ABIERTO CON ÍNDICE VIRTUAL" */}
      <Dialog open={Boolean(openBook)} onClose={() => setOpenBook(null)} maxWidth="md" fullWidth>
        {openBook && (
          <>
            <Box sx={{ height: 7, background: `linear-gradient(90deg, ${openBook.spineColor}, #FF00E5)` }} />
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
              <Box>
                <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 0.75 }}>
                  <Chip
                    size="small"
                    label={openBook.categoryName}
                    sx={{ fontWeight: 800, backgroundColor: `${openBook.spineColor}26`, color: openBook.spineColor }}
                  />
                  {openBook.subtopic && (
                    <Chip size="small" variant="outlined" color="secondary" label={`Tema: ${openBook.subtopic}`} />
                  )}
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`Nivel: ${TIER_LABELS[openBook.pedagogyTier] || openBook.pedagogyTier}`}
                  />
                  <Chip
                    size="small"
                    color="primary"
                    variant="outlined"
                    label={`${openBookChapters.length} ${openBookChapters.length === 1 ? 'tema' : 'temas'} en índice`}
                  />
                </Box>
                <Typography variant="h5" fontWeight={900}>
                  {openBook.title}
                </Typography>
                {openBook.subtitle && (
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    {openBook.subtitle}
                  </Typography>
                )}
              </Box>
              <IconButton size="small" onClick={() => setOpenBook(null)}>
                <CloseRoundedIcon />
              </IconButton>
            </DialogTitle>

            <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2.25 }}>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                {openBook.summary}
              </Typography>

              {/* BUSCADOR INTERACTIVO DE HOJAS DE DATOS (solo para libros de Datasheets) */}
              {(openBook.categorySlug === 'datasheets' ||
                openBook.title.toLowerCase().includes('datasheet')) && (
                <Paper
                  variant="outlined"
                  sx={{
                    p: { xs: 2, md: 2.5 },
                    borderRadius: 3.5,
                    border: '1.5px solid rgba(0, 245, 212, 0.55)',
                    background: isDark
                      ? 'linear-gradient(135deg, rgba(6, 63, 59, 0.78) 0%, rgba(14, 34, 58, 0.82) 100%)'
                      : 'linear-gradient(135deg, #ECFEFF 0%, #F0FDFA 100%)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1.5,
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                    <Typography variant="subtitle1" fontWeight={900} color="primary">
                      📄 Buscador Instantáneo de Datasheets y Módulos
                    </Typography>
                    <Chip
                      size="small"
                      variant="outlined"
                      label="Link HTTPS Verificado"
                      sx={{ fontWeight: 800, borderColor: '#00F5D4', color: '#00F5D4' }}
                    />
                  </Box>

                  <Box
                    component="form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleOpenDatasheetSearch();
                    }}
                    sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}
                  >
                    <TextField
                      size="small"
                      sx={{ flex: 1, minWidth: 230 }}
                      placeholder="Escribe la matrícula del componente o módulo (ej. NE555, IRFZ44N, ST62T10, ESP32-S3, LM358)..."
                      value={datasheetQuery}
                      onChange={(e) => {
                        setDatasheetQuery(e.target.value);
                        if (datasheetError) setDatasheetError(null);
                      }}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <SearchRoundedIcon fontSize="small" color="primary" />
                          </InputAdornment>
                        ),
                      }}
                    />
                    <Button
                      type="submit"
                      variant="contained"
                      color="primary"
                      endIcon={<OpenInNewRoundedIcon />}
                      sx={{ fontWeight: 900, whiteSpace: 'nowrap' }}
                    >
                      Buscar Datasheet (Link URL)
                    </Button>
                  </Box>

                  {datasheetError && (
                    <Alert severity="warning" sx={{ py: 0.25, borderRadius: 2 }}>
                      {datasheetError}
                    </Alert>
                  )}

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                    <Box sx={{ display: 'flex', gap: 0.65, flexWrap: 'wrap', alignItems: 'center' }}>
                      <Typography variant="caption" fontWeight={800} color="text.secondary">
                        Ejemplos:
                      </Typography>
                      {DATASHEET_QUICK_PARTS.map((part) => (
                        <Chip
                          key={part}
                          size="small"
                          label={part}
                          variant="outlined"
                          clickable
                          onClick={() => {
                            setDatasheetQuery(part);
                            setDatasheetError(null);
                          }}
                          sx={{ fontWeight: 700, fontSize: '0.72rem' }}
                        />
                      ))}
                    </Box>

                    <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                      <Button
                        size="small"
                        variant="outlined"
                        color="secondary"
                        endIcon={<OpenInNewRoundedIcon sx={{ fontSize: 14 }} />}
                        onClick={() =>
                          handleOpenDatasheetSearch(
                            datasheetQuery || 'NE555',
                            'https://www.alldatasheet.com/view.jsp?Searchword={QUERY}',
                          )
                        }
                      >
                        AllDatasheet
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        color="info"
                        endIcon={<OpenInNewRoundedIcon sx={{ fontSize: 14 }} />}
                        onClick={() =>
                          handleOpenDatasheetSearch(
                            datasheetQuery || 'NE555',
                            'https://octopart.com/search?q={QUERY}',
                          )
                        }
                      >
                        Octopart
                      </Button>
                    </Box>
                  </Box>
                </Paper>
              )}

              {/* Facade Lazy-Load para video principal o video de capítulo seleccionado */}
              {(activeChapterVideoId || openBookVideoId) && (
                <Paper
                  variant="outlined"
                  sx={{
                    p: 1.5,
                    borderRadius: 3,
                    borderColor: 'rgba(0, 245, 212, 0.5)',
                    backgroundColor: 'rgba(2, 18, 21, 0.75)',
                  }}
                >
                  {activeChapterVideoId && (
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography variant="caption" fontWeight={800} color="primary">
                        🎬 Reproduciendo tema: {activeChapterVideoTitle}
                      </Typography>
                      <Button
                        size="small"
                        color="inherit"
                        onClick={() => {
                          setActiveChapterVideoId(null);
                          setActiveChapterVideoTitle('');
                        }}
                      >
                        Cerrar video
                      </Button>
                    </Box>
                  )}
                  <Box
                    sx={{
                      position: 'relative',
                      width: '100%',
                      paddingTop: '56.25%',
                      borderRadius: 2.5,
                      overflow: 'hidden',
                      backgroundColor: '#021215',
                    }}
                  >
                    {activeChapterVideoId ? (
                      <iframe
                        src={getYouTubeEmbedUrl(activeChapterVideoId)}
                        title={activeChapterVideoTitle}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        loading="lazy"
                        referrerPolicy="strict-origin-when-cross-origin"
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                      />
                    ) : !bookVideoPlaying ? (
                      <Box
                        onClick={() => setBookVideoPlaying(true)}
                        sx={{
                          position: 'absolute',
                          inset: 0,
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundImage: `linear-gradient(180deg, rgba(2,18,21,0.35), rgba(2,18,21,0.78)), url(${getYouTubeThumbnailUrl(openBookVideoId!)})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }}
                      >
                        <Button
                          variant="contained"
                          color="primary"
                          size="large"
                          startIcon={<PlayCircleFilledRoundedIcon />}
                          sx={{ borderRadius: 99, fontWeight: 900 }}
                        >
                          Reproducir Video-Tutorial (YouTube)
                        </Button>
                      </Box>
                    ) : (
                      <iframe
                        src={getYouTubeEmbedUrl(openBookVideoId!)}
                        title={openBook.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        loading="lazy"
                        referrerPolicy="strict-origin-when-cross-origin"
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                      />
                    )}
                  </Box>
                </Paper>
              )}

              {/* ÍNDICE VIRTUAL DEL LIBRO + BUSCADOR INTERNO DE TEMAS */}
              <Paper
                variant="outlined"
                sx={{
                  p: { xs: 2, md: 2.5 },
                  borderRadius: 3.5,
                  borderColor: `${openBook.spineColor}55`,
                  background: isDark
                    ? 'linear-gradient(180deg, rgba(5, 42, 41, 0.72) 0%, rgba(2, 20, 22, 0.85) 100%)'
                    : 'rgba(240, 253, 250, 0.85)',
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <FormatListNumberedRoundedIcon sx={{ color: openBook.spineColor }} />
                    <Typography variant="subtitle1" fontWeight={900}>
                      Índice Virtual del Libro
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    variant="text"
                    color="secondary"
                    startIcon={<AddCircleOutlineRoundedIcon />}
                    onClick={() => {
                      setShowManualForm((v) => !v);
                      setChapterError(null);
                      if (chapterQuery.trim() && !manualTitle) {
                        setManualTitle(chapterQuery.trim());
                      }
                    }}
                  >
                    {showManualForm ? 'Ocultar formulario' : 'Agregar tema faltante'}
                  </Button>
                </Box>

                {/* Buscador interno de temas */}
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Buscar tema, apartado o potencia (ej. Clase D, 500 W, TDA, Pinout, I2C)..."
                  value={chapterQuery}
                  onChange={(e) => {
                    setChapterQuery(e.target.value);
                    setChapterError(null);
                  }}
                  sx={{ mb: 2 }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchRoundedIcon fontSize="small" color="primary" />
                      </InputAdornment>
                    ),
                    endAdornment: chapterQuery ? (
                      <InputAdornment position="end">
                        <IconButton size="small" onClick={() => setChapterQuery('')}>
                          <CloseRoundedIcon fontSize="small" />
                        </IconButton>
                      </InputAdornment>
                    ) : null,
                  }}
                />

                {chapterError && (
                  <Alert severity="error" onClose={() => setChapterError(null)} sx={{ mb: 2, borderRadius: 2 }}>
                    {chapterError}
                  </Alert>
                )}

                {/* Lista Editorial Numerada (01, 02, 03...) agrupada por Apartados (`section`) */}
                {filteredBookChapters.length > 0 ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {groupedBookChapters.map((group) => (
                      <Box key={group.section || '__default__'} sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                        {group.section && (
                          <Box
                            sx={{
                              px: 1.75,
                              py: 0.9,
                              borderRadius: 2.25,
                              border: '1px solid rgba(245, 158, 11, 0.45)',
                              borderLeft: '4px solid #00F5D4',
                              background: isDark
                                ? 'linear-gradient(90deg, rgba(0, 245, 212, 0.14) 0%, rgba(245, 158, 11, 0.14) 100%)'
                                : 'linear-gradient(90deg, rgba(13, 148, 136, 0.12) 0%, rgba(245, 158, 11, 0.14) 100%)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: 1,
                            }}
                          >
                            <Typography variant="subtitle2" fontWeight={900} sx={{ color: isDark ? '#00F5D4' : '#0F766E' }}>
                              ⚡ Apartado: {group.section}
                            </Typography>
                            <Chip
                              size="small"
                              label={`${group.items.length} ${group.items.length === 1 ? 'tema' : 'temas'}`}
                              sx={{
                                height: 20,
                                fontSize: '0.68rem',
                                fontWeight: 900,
                                borderColor: '#F59E0B',
                                color: '#F59E0B',
                              }}
                              variant="outlined"
                            />
                          </Box>
                        )}

                        {group.items.map(({ chapter: ch, globalIdx }) => {
                          const badge = RESOURCE_TYPE_BADGE[ch.resourceType] || RESOURCE_TYPE_BADGE.WEB_TOOL;
                          const ytId = extractYouTubeVideoId(ch.url);
                          const numStr = String(globalIdx + 1).padStart(2, '0');
                          return (
                            <Box
                              key={ch.id}
                              sx={{
                                p: 1.35,
                                borderRadius: 2.5,
                                border: '1px solid',
                                borderColor: 'divider',
                                backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.7)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 1.5,
                                flexWrap: 'wrap',
                                transition: 'border-color 0.18s ease',
                                '&:hover': { borderColor: openBook.spineColor },
                              }}
                            >
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flex: 1, minWidth: 220 }}>
                                <Typography
                                  variant="subtitle2"
                                  fontWeight={900}
                                  sx={{
                                    color: openBook.spineColor,
                                    fontFamily: 'monospace',
                                    fontSize: '0.95rem',
                                    flexShrink: 0,
                                  }}
                                >
                                  {numStr}
                                </Typography>
                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                                    <Typography variant="body2" fontWeight={800}>
                                      {ch.title}
                                    </Typography>
                                    <Chip
                                      size="small"
                                      label={`${badge.icon} ${badge.label}`}
                                      sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                                    />
                                    {ch.powerRating && (
                                      <Chip
                                        size="small"
                                        label={`⚡ ${ch.powerRating}`}
                                        sx={{
                                          height: 22,
                                          fontSize: '0.7rem',
                                          fontWeight: 900,
                                          backgroundColor: 'rgba(245, 158, 11, 0.16)',
                                          border: '1px solid rgba(245, 158, 11, 0.55)',
                                          color: isDark ? '#FBBF24' : '#B45309',
                                        }}
                                      />
                                    )}
                                    {ch.createdBy === 'USER' && (
                                      <Chip
                                        size="small"
                                        variant="outlined"
                                        color="secondary"
                                        label="Aporte comunidad"
                                        sx={{ height: 20, fontSize: '0.66rem', fontWeight: 700 }}
                                      />
                                    )}
                                  </Box>
                                  {ch.note && (
                                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
                                      {ch.note}
                                    </Typography>
                                  )}
                                </Box>
                                {/* Línea punteada editorial */}
                                <Box
                                  sx={{
                                    display: { xs: 'none', sm: 'block' },
                                    flexGrow: 0.35,
                                    minWidth: 24,
                                    borderBottom: '1px dotted rgba(148,163,184,0.45)',
                                  }}
                                />
                              </Box>

                              {ytId ? (
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="primary"
                                  startIcon={<PlayCircleFilledRoundedIcon />}
                                  onClick={() => {
                                    setActiveChapterVideoId(ytId);
                                    setActiveChapterVideoTitle(ch.title);
                                  }}
                                >
                                  Ver Video
                                </Button>
                              ) : (
                                <Button
                                  size="small"
                                  variant="outlined"
                                  color="primary"
                                  endIcon={<OpenInNewRoundedIcon />}
                                  href={ch.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  Abrir Guía / Link
                                </Button>
                              )}
                            </Box>
                          );
                        })}
                      </Box>
                    ))}
                  </Box>
                ) : (
                  /* FLUJO: TEMA NO ENCONTRADO -> CREAR TEMA AUTOMÁTICAMENTE O CON URL MANUAL */
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 2.5,
                      borderRadius: 3,
                      borderColor: 'rgba(255, 0, 229, 0.45)',
                      backgroundColor: 'rgba(255, 0, 229, 0.06)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 1.5,
                    }}
                  >
                    <Typography variant="subtitle2" fontWeight={900}>
                      No encontramos "{chapterQuery.trim()}" en el índice de este libro
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Puedes crear este tema al instante con una URL educativa verificada o pegar tu propio enlace oficial HTTPS.
                    </Typography>

                    {!isAuthenticated ? (
                      <Button
                        size="small"
                        variant="contained"
                        color="secondary"
                        sx={{ alignSelf: 'flex-start' }}
                        onClick={() => navigate('/login')}
                      >
                        Inicia sesión para agregar temas al índice
                      </Button>
                    ) : (
                      <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
                        <Button
                          size="small"
                          variant="contained"
                          color="primary"
                          disabled={creatingChapter}
                          startIcon={<AutoAwesomeRoundedIcon />}
                          onClick={() => handleAutoCreateChapter(chapterQuery)}
                        >
                          {creatingChapter
                            ? 'Creando tema...'
                            : 'Crear tema automáticamente con URL verificada'}
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          color="secondary"
                          startIcon={<LinkRoundedIcon />}
                          onClick={() => {
                            setManualTitle(chapterQuery.trim());
                            setShowManualForm(true);
                          }}
                        >
                          O pega tu propia URL (https://...)
                        </Button>
                      </Box>
                    )}
                  </Paper>
                )}

                {/* Formulario desplegable para pegar URL propia (HTTPS) */}
                {showManualForm && (
                  <Box
                    component="form"
                    onSubmit={handleManualCreateChapter}
                    sx={{
                      mt: 2,
                      p: 2,
                      borderRadius: 2.5,
                      border: '1px solid rgba(0, 245, 212, 0.38)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 1.5,
                    }}
                  >
                    <Typography variant="caption" fontWeight={900} color="primary">
                      Agregar Tema al Índice Virtual
                    </Typography>
                    {!isAuthenticated ? (
                      <Alert severity="info" sx={{ borderRadius: 2 }}>
                        Inicia sesión para aportar nuevos temas al índice compartido de la Biblioteca.
                      </Alert>
                    ) : (
                      <>
                        <Grid container spacing={1.25}>
                          <Grid item xs={12} sm={7}>
                            <TextField
                              fullWidth
                              size="small"
                              required
                              label="Nombre del Tema"
                              placeholder="ej. Interrupciones Externas en Arduino"
                              value={manualTitle}
                              onChange={(e) => setManualTitle(e.target.value)}
                            />
                          </Grid>
                          <Grid item xs={12} sm={5}>
                            <FormControl fullWidth size="small">
                              <InputLabel>Tipo de Recurso</InputLabel>
                              <Select
                                label="Tipo de Recurso"
                                value={manualType}
                                onChange={(e) => setManualType(e.target.value)}
                              >
                                <MenuItem value="WEB_TOOL">🌐 Web / Documentación</MenuItem>
                                <MenuItem value="YOUTUBE">🎬 Video YouTube</MenuItem>
                                <MenuItem value="PDF_GUIDE">📘 Guía / PDF</MenuItem>
                                <MenuItem value="DATASHEET">📄 Datasheet</MenuItem>
                                <MenuItem value="SIMULATOR">🔬 Simulador</MenuItem>
                              </Select>
                            </FormControl>
                          </Grid>
                        </Grid>
                        <TextField
                          fullWidth
                          size="small"
                          required
                          label="URL HTTPS Oficial (https://...)"
                          placeholder="https://docs.arduino.cc/..."
                          value={manualUrl}
                          onChange={(e) => setManualUrl(e.target.value)}
                        />
                        <TextField
                          fullWidth
                          size="small"
                          label="Nota breve (opcional)"
                          value={manualNote}
                          onChange={(e) => setManualNote(e.target.value)}
                        />
                        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          {manualTitle.trim() && (
                            <Button
                              size="small"
                              variant="outlined"
                              color="secondary"
                              disabled={creatingChapter}
                              startIcon={<AutoAwesomeRoundedIcon />}
                              onClick={() => handleAutoCreateChapter(manualTitle)}
                            >
                              Auto-generar URL verificada
                            </Button>
                          )}
                          <Button
                            type="submit"
                            size="small"
                            variant="contained"
                            color="primary"
                            disabled={creatingChapter}
                          >
                            {creatingChapter ? 'Guardando...' : 'Guardar en el Índice'}
                          </Button>
                        </Box>
                      </>
                    )}
                  </Box>
                )}
              </Paper>

              {openBook.tags && (
                <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                  {openBook.tags
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean)
                    .map((tag) => (
                      <Chip key={tag} size="small" label={`#${tag}`} variant="outlined" />
                    ))}
                </Box>
              )}

              <Divider />

              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: 'space-between' }}>
                <Button
                  variant="outlined"
                  color="secondary"
                  startIcon={<AutoAwesomeRoundedIcon />}
                  onClick={() => handleAskMagia(openBook)}
                >
                  Consultar este tema con MagIA
                </Button>
                <Button
                  variant="contained"
                  color="primary"
                  endIcon={<OpenInNewRoundedIcon />}
                  href={openBook.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir Portada / Recurso Principal
                </Button>
              </Box>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setOpenBook(null)}>Cerrar Libro</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Snackbar open={Boolean(snackbar)} autoHideDuration={3500} onClose={() => setSnackbar('')} message={snackbar} />
    </Box>
  );
};
