import React, { useMemo, useState } from 'react';
import {
  Alert,
  AppBar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import MyLocationRoundedIcon from '@mui/icons-material/MyLocationRounded';
import ShoppingCartRoundedIcon from '@mui/icons-material/ShoppingCartRounded';
import ViewInArRoundedIcon from '@mui/icons-material/ViewInArRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import MapRoundedIcon from '@mui/icons-material/MapRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { useThemeContext } from '../context/ThemeContext';

const COUNTRIES: Array<{ code: string; name: string; mlDomain: string; amazonDomain: string }> = [
  { code: 'VE', name: 'Venezuela', mlDomain: 'listado.mercadolibre.com.ve', amazonDomain: 'www.amazon.com' },
  { code: 'CO', name: 'Colombia', mlDomain: 'listado.mercadolibre.com.co', amazonDomain: 'www.amazon.com' },
  { code: 'MX', name: 'México', mlDomain: 'listado.mercadolibre.com.mx', amazonDomain: 'www.amazon.com.mx' },
  { code: 'AR', name: 'Argentina', mlDomain: 'listado.mercadolibre.com.ar', amazonDomain: 'www.amazon.com' },
  { code: 'CL', name: 'Chile', mlDomain: 'listado.mercadolibre.cl', amazonDomain: 'www.amazon.com' },
  { code: 'PE', name: 'Perú', mlDomain: 'listado.mercadolibre.com.pe', amazonDomain: 'www.amazon.com' },
  { code: 'EC', name: 'Ecuador', mlDomain: 'listado.mercadolibre.com.ec', amazonDomain: 'www.amazon.com' },
  { code: 'ES', name: 'España', mlDomain: 'www.amazon.es', amazonDomain: 'www.amazon.es' },
  { code: 'US', name: 'Estados Unidos', mlDomain: 'www.amazon.com', amazonDomain: 'www.amazon.com' },
];

const QUICK_PRESETS = [
  'ESP32 DevKit v1',
  'Arduino UNO R3',
  'Sensor ultrasónico HC-SR04',
  'Servomotor SG90',
  'Multímetro digital escolar',
  'Filamento PLA 1.75mm',
  'Servicio de impresión 3D PLA',
  'Kit resistencias 220 ohm y LEDs',
];

export const MaterialsFinderPage: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { toggleTheme } = useThemeContext();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialItems = (searchParams.get('items') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const [countryCode, setCountryCode] = useState('VE');
  const [city, setCity] = useState('Caracas');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const [query, setQuery] = useState(initialItems[0] || 'ESP32 DevKit v1');
  const [bomList, setBomList] = useState<string[]>(
    initialItems.length > 0 ? initialItems : ['ESP32 DevKit v1', 'Sensor HC-SR04', 'Carcasa impresa en 3D PLA'],
  );
  const [snackbar, setSnackbar] = useState('');

  const country = COUNTRIES.find((c) => c.code === countryCode) || COUNTRIES[0];

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      setSnackbar('Tu navegador no soporta geolocalización; escribe tu ciudad manualmente.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
        });
        setLocating(false);
        setSnackbar('Ubicación GPS detectada para búsquedas locales en mapas.');
      },
      () => {
        setLocating(false);
        setSnackbar('Permiso de ubicación denegado. Usa el selector de país y ciudad.');
      },
      { timeout: 8000 },
    );
  };

  const buildLinks = (term: string) => {
    const encoded = encodeURIComponent(term);
    const mlSlug = encodeURIComponent(term.toLowerCase().replace(/\s+/g, '-'));
    const mapLoc = coords
      ? `@${coords.lat},${coords.lng},13z`
      : encodeURIComponent(`${city}, ${country.name}`);

    return {
      mercadolibre:
        country.code === 'ES' || country.code === 'US'
          ? `https://${country.amazonDomain}/s?k=${encoded}`
          : `https://${country.mlDomain}/${mlSlug}`,
      amazon: `https://${country.amazonDomain}/s?k=${encoded}`,
      aliexpress: `https://www.aliexpress.com/wholesale?SearchText=${encoded}`,
      mapsElectronics: `https://www.google.com/maps/search/${encodeURIComponent(
        `tienda electronica ${term} ${city} ${country.name}`,
      )}/${coords ? mapLoc : ''}`,
      maps3dPrint: `https://www.google.com/maps/search/${encodeURIComponent(
        `servicio impresion 3D PLA ${city} ${country.name}`,
      )}/${coords ? mapLoc : ''}`,
    };
  };

  const links = useMemo(() => buildLinks(query), [query, country, city, coords]);

  const masterAiPrompt = useMemo(() => {
    const itemsText = bomList.map((i, idx) => `${idx + 1}. ${i}`).join('\n');
    return [
      `Actúa como asesor técnico de electrónica y fabricación digital para un proyecto en MagIA-Control.`,
      `Ubicación del estudiante: ${city}, ${country.name}${coords ? ` (GPS: ${coords.lat}, ${coords.lng})` : ''}.`,
      `Necesito conseguir los siguientes materiales, componentes y/o servicio de impresión 3D:`,
      itemsText,
      ``,
      `Por favor ayúdame con:`,
      `1. Tiendas locales de electrónica y servicios de impresión 3D confiables en ${city} (${country.name}) o con envío nacional (MercadoLibre / distribuidores).`,
      `2. Precios aproximados en moneda local y USD, más opciones equivalentes si algún componente no está disponible.`,
      `3. Recomendación de material (PLA vs PETG, tornillería M3) para evitar usar cartón y lograr un acabado profesional.`,
    ].join('\n');
  }, [bomList, city, country.name, coords]);

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(masterAiPrompt);
    setSnackbar('Prompt Maestro copiado. Pégalo en Gemini, ChatGPT o Perplexity.');
  };

  const handleAddToBom = () => {
    const clean = query.trim();
    if (!clean) return;
    if (!bomList.includes(clean)) {
      setBomList((prev) => [...prev, clean]);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: 'transparent' }}>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          backgroundColor: isDark ? 'rgba(3, 30, 31, 0.8)' : 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(14px)',
          borderBottom: '1px solid',
          borderColor: 'divider',
          color: 'text.primary',
        }}
      >
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ justifyContent: 'space-between', gap: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
                <Logo size="small" />
              </Box>
              <Button size="small" variant="outlined" startIcon={<HomeRoundedIcon />} onClick={() => navigate('/')}>
                Portal Inicio
              </Button>
              <Button size="small" onClick={() => navigate('/cursos')}>
                Cursos
              </Button>
              <Button size="small" onClick={() => navigate('/dashboard')}>
                Proyectos
              </Button>
            </Box>
            <Tooltip title="Cambiar tema">
              <IconButton onClick={toggleTheme} color="primary">
                {isDark ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}
              </IconButton>
            </Tooltip>
          </Toolbar>
        </Container>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Paper
          sx={{
            p: 3.5,
            mb: 3,
            borderRadius: 4,
            border: '1px solid rgba(0, 212, 255, 0.3)',
          }}
        >
          <Typography variant="h4" fontWeight={900} gutterBottom>
            Buscador Geolocalizado de Materiales, Componentes y Servicios 3D
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 2.5 }}>
            Encuentra componentes electrónicos, herramientas y servicios de impresión 3D para tus
            carcasas en tu ciudad, en tiendas online (MercadoLibre, Amazon, AliExpress) o usando
            agentes externos de IA con un prompt técnico ya listo.
          </Typography>

          {/* Selector de Ubicación */}
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth size="small">
                <InputLabel>País</InputLabel>
                <Select
                  value={countryCode}
                  label="País"
                  onChange={(e) => setCountryCode(e.target.value)}
                >
                  {COUNTRIES.map((c) => (
                    <MenuItem key={c.code} value={c.code}>
                      {c.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                size="small"
                fullWidth
                label="Ciudad / Zona"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <Button
                fullWidth
                variant="outlined"
                color="primary"
                startIcon={<MyLocationRoundedIcon />}
                onClick={handleGeolocate}
                disabled={locating}
              >
                {locating
                  ? 'Detectando GPS...'
                  : coords
                    ? `GPS activo (${coords.lat}, ${coords.lng})`
                    : 'Detectar mi Ubicación GPS'}
              </Button>
            </Grid>
          </Grid>
        </Paper>

        <Grid container spacing={3}>
          {/* Buscador Multi-Tienda */}
          <Grid item xs={12} md={7}>
            <Card sx={{ borderRadius: 3.5, mb: 3 }}>
              <CardContent sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Typography variant="h6" fontWeight={800}>
                  1. Buscar Componente, Herramienta o Servicio 3D
                </Typography>

                <Box sx={{ display: 'flex', gap: 1 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label="¿Qué necesitas conseguir?"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <Button variant="outlined" onClick={handleAddToBom} sx={{ whiteSpace: 'nowrap' }}>
                    + A mi Lista
                  </Button>
                </Box>

                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                  {QUICK_PRESETS.map((preset) => (
                    <Chip
                      key={preset}
                      label={preset}
                      size="small"
                      clickable
                      onClick={() => setQuery(preset)}
                      variant={query === preset ? 'filled' : 'outlined'}
                      color={query === preset ? 'primary' : 'default'}
                    />
                  ))}
                </Box>

                <Typography variant="subtitle2" fontWeight={700} sx={{ mt: 1 }}>
                  Abrir búsqueda directa para "{query}" en {city}, {country.name}:
                </Typography>

                <Grid container spacing={1.5}>
                  <Grid item xs={12} sm={6}>
                    <Button
                      fullWidth
                      variant="contained"
                      color="warning"
                      startIcon={<ShoppingCartRoundedIcon />}
                      endIcon={<OpenInNewRoundedIcon />}
                      href={links.mercadolibre}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      MercadoLibre ({country.name})
                    </Button>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Button
                      fullWidth
                      variant="contained"
                      color="primary"
                      startIcon={<ShoppingCartRoundedIcon />}
                      endIcon={<OpenInNewRoundedIcon />}
                      href={links.amazon}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Amazon
                    </Button>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Button
                      fullWidth
                      variant="outlined"
                      color="error"
                      startIcon={<ShoppingCartRoundedIcon />}
                      endIcon={<OpenInNewRoundedIcon />}
                      href={links.aliexpress}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      AliExpress (Global)
                    </Button>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Button
                      fullWidth
                      variant="outlined"
                      color="success"
                      startIcon={<MapRoundedIcon />}
                      endIcon={<OpenInNewRoundedIcon />}
                      href={links.mapsElectronics}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Tiendas Electrónica en {city}
                    </Button>
                  </Grid>
                  <Grid item xs={12}>
                    <Button
                      fullWidth
                      variant="contained"
                      color="secondary"
                      startIcon={<ViewInArRoundedIcon />}
                      endIcon={<OpenInNewRoundedIcon />}
                      href={links.maps3dPrint}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Servicios Locales de Impresión 3D cerca de {city} (Google Maps)
                    </Button>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>

          {/* Lista de Materiales (BOM) + Asistente con IA Externa */}
          <Grid item xs={12} md={5}>
            <Card sx={{ borderRadius: 3.5, borderColor: 'rgba(255, 0, 229, 0.35)' }}>
              <CardContent sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AutoAwesomeRoundedIcon color="secondary" />
                  <Typography variant="h6" fontWeight={800}>
                    2. Lista de Materiales + Agente IA Externo
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                  {bomList.map((item) => (
                    <Chip
                      key={item}
                      label={item}
                      onDelete={() => setBomList((prev) => prev.filter((x) => x !== item))}
                      color="primary"
                      variant="outlined"
                      size="small"
                    />
                  ))}
                </Box>

                <Alert severity="info" sx={{ py: 0.5 }}>
                  Copia este <strong>Prompt Maestro</strong> y ábrelo en Gemini, ChatGPT o
                  Perplexity para cotizar tu proyecto completo y encontrar reemplazos en tu ciudad:
                </Alert>

                <TextField
                  multiline
                  rows={7}
                  value={masterAiPrompt}
                  InputProps={{ readOnly: true }}
                  fullWidth
                  sx={{ fontFamily: 'monospace' }}
                />

                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Button
                    variant="contained"
                    color="secondary"
                    startIcon={<ContentCopyRoundedIcon />}
                    onClick={handleCopyPrompt}
                    fullWidth
                  >
                    Copiar Prompt Maestro
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    endIcon={<OpenInNewRoundedIcon />}
                    href="https://gemini.google.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ flexGrow: 1 }}
                  >
                    Abrir Gemini
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    endIcon={<OpenInNewRoundedIcon />}
                    href={`https://chatgpt.com/?q=${encodeURIComponent(masterAiPrompt)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ flexGrow: 1 }}
                  >
                    Abrir ChatGPT
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    endIcon={<OpenInNewRoundedIcon />}
                    href={`https://www.perplexity.ai/search?q=${encodeURIComponent(masterAiPrompt)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ flexGrow: 1 }}
                  >
                    Perplexity
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Container>

      <Snackbar
        open={Boolean(snackbar)}
        autoHideDuration={3500}
        onClose={() => setSnackbar('')}
        message={snackbar}
      />
    </Box>
  );
};
