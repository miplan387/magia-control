import React, { useEffect, useState } from 'react';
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
  Grid,
  IconButton,
  Paper,
  Snackbar,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Toolbar,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import { useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { useThemeContext } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { billingApi, organizationsApi } from '../lib/api';
import type { BillingPlan } from '../lib/api';

export const PricingPage: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { toggleTheme } = useThemeContext();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [currentPlan, setCurrentPlan] = useState('Explorador Free');
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [loading, setLoading] = useState(true);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);

  // Modal solicitud para Colegios Privados
  const [schoolModal, setSchoolModal] = useState(false);
  const [schoolForm, setSchoolForm] = useState({
    name: '',
    country: 'Venezuela',
    city: '',
    contactName: '',
    contactEmail: '',
    planName: 'Colegio Plan Aula',
    maxSeats: 40,
  });
  const [snackbar, setSnackbar] = useState('');

  useEffect(() => {
    Promise.all([
      billingApi.getPlans(),
      isAuthenticated ? billingApi.getMyBilling().catch(() => null) : Promise.resolve(null),
    ])
      .then(([pList, myBill]) => {
        setPlans(pList);
        if (myBill?.planName) setCurrentPlan(myBill.planName);
      })
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  const handleCheckout = async (plan: BillingPlan) => {
    if (!isAuthenticated) {
      navigate('/register');
      return;
    }
    setBusyPlanId(plan.id);
    try {
      const res = await billingApi.checkout(plan.id, cycle);
      if (res.mode === 'stripe' && res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
        return;
      }
      setCurrentPlan(plan.name);
      setSnackbar(res.message || `Plan "${plan.name}" activado correctamente.`);
    } catch (err: unknown) {
      setSnackbar(err instanceof Error ? err.message : 'Error al iniciar suscripción.');
    } finally {
      setBusyPlanId(null);
    }
  };

  const handleSchoolInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await organizationsApi.submitInquiry(schoolForm);
      setSchoolModal(false);
      setSnackbar('¡Solicitud institucional enviada! Ya está registrada en el Panel Admin.');
    } catch (err: unknown) {
      setSnackbar(err instanceof Error ? err.message : 'No se pudo enviar la solicitud.');
    }
  };

  const individualPlans = plans.filter((p) => !p.name.toLowerCase().includes('colegio'));
  const schoolPlans = plans.filter((p) => p.name.toLowerCase().includes('colegio'));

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
          <Toolbar disableGutters sx={{ justifyContent: 'space-between' }}>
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
            <IconButton onClick={toggleTheme} color="primary">
              {isDark ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}
            </IconButton>
          </Toolbar>
        </Container>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: 5 }}>
        <Box sx={{ textAlign: 'center', mb: 4 }}>
          <Chip label={`Tu plan actual: ${currentPlan}`} color="primary" variant="outlined" sx={{ mb: 1.5, fontWeight: 700 }} />
          <Typography variant="h3" fontWeight={900} gutterBottom>
            Planes Flexibles para Estudiantes, Familias, Makers y Colegios
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 680, mx: 'auto', mb: 3 }}>
            El núcleo de <strong>Desarrollo de Proyectos es gratis para siempre</strong>. Suscríbete
            para dominar los Cursos Didácticos o desbloquear herramientas profesionales y licencias
            anuales escolares.
          </Typography>

          <ToggleButtonGroup
            exclusive
            value={cycle}
            onChange={(_, v) => v && setCycle(v)}
            color="secondary"
            size="small"
          >
            <ToggleButton value="monthly" sx={{ px: 2.5, fontWeight: 700 }}>
              Facturación Mensual
            </ToggleButton>
            <ToggleButton value="yearly" sx={{ px: 2.5, fontWeight: 700 }}>
              Anual (Ahorra hasta 25%)
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            <Grid container spacing={2.5} sx={{ mb: 6 }}>
              {individualPlans.map((plan) => {
                const isPopular = Boolean(plan.features?.popular);
                const isActive = currentPlan === plan.name;
                const displayPrice =
                  plan.price === 0
                    ? 0
                    : cycle === 'yearly' && plan.features?.annualPrice
                      ? Number((plan.features.annualPrice / 12).toFixed(2))
                      : plan.price;

                return (
                  <Grid item xs={12} sm={6} lg={3} key={plan.id}>
                    <Card
                      sx={{
                        height: '100%',
                        borderRadius: 3.5,
                        display: 'flex',
                        flexDirection: 'column',
                        border: isPopular ? '2px solid #FF00E5' : '1px solid',
                        borderColor: isPopular ? '#FF00E5' : 'divider',
                      }}
                    >
                      <CardContent sx={{ p: 3, flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Typography variant="h6" fontWeight={800}>
                            {plan.name}
                          </Typography>
                          {isPopular && <Chip label="Popular" size="small" color="secondary" />}
                        </Box>
                        <Typography variant="caption" color="text.secondary">
                          {plan.features?.tagline}
                        </Typography>
                        <Box sx={{ my: 1 }}>
                          <Typography variant="h4" fontWeight={900} color="primary.main">
                            ${displayPrice}
                            <Typography component="span" variant="caption" color="text.secondary">
                              {plan.price === 0 ? ' / siempre' : ' USD / mes'}
                            </Typography>
                          </Typography>
                          {cycle === 'yearly' && plan.features?.annualPrice && (
                            <Typography variant="caption" color="secondary.main" fontWeight={700}>
                              Facturado ${plan.features.annualPrice} USD al año
                            </Typography>
                          )}
                        </Box>

                        <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                          {(plan.features?.items || []).map((item) => (
                            <Box key={item} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                              <CheckCircleRoundedIcon sx={{ fontSize: 16, color: '#10B981', mt: 0.3 }} />
                              <Typography variant="caption">{item}</Typography>
                            </Box>
                          ))}
                        </Box>

                        <Button
                          fullWidth
                          variant={isPopular ? 'contained' : 'outlined'}
                          color={isPopular ? 'secondary' : 'primary'}
                          disabled={isActive || busyPlanId === plan.id}
                          onClick={() => handleCheckout(plan)}
                          sx={{ mt: 2 }}
                        >
                          {isActive
                            ? 'Plan Actual'
                            : busyPlanId === plan.id
                              ? 'Procesando...'
                              : plan.price === 0
                                ? 'Comenzar Gratis'
                                : 'Suscribirme'}
                        </Button>
                      </CardContent>
                    </Card>
                  </Grid>
                );
              })}
            </Grid>

            {/* Sección B2B Colegios Privados */}
            <Paper
              sx={{
                p: { xs: 3, md: 4 },
                borderRadius: 4,
                border: '1px solid rgba(0, 212, 255, 0.35)',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                <SchoolRoundedIcon color="primary" sx={{ fontSize: 34 }} />
                <Typography variant="h5" fontWeight={900}>
                  Licencias Anuales para Colegios Privados, Institutos y Universidades
                </Typography>
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Equipa tus aulas STEAM con laboratorios virtuales, capacitación docente y portafolio
                de ferias de ciencias desde ~\$8 a \$15 USD por estudiante al año.
              </Typography>

              <Grid container spacing={3}>
                {schoolPlans.map((sp) => (
                  <Grid item xs={12} md={6} key={sp.id}>
                    <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, height: '100%', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      <Typography variant="h6" fontWeight={800}>
                        {sp.name}
                      </Typography>
                      <Typography variant="h4" fontWeight={900} color="secondary.main">
                        ${sp.price} USD{' '}
                        <Typography component="span" variant="body2" color="text.secondary">
                          / año
                        </Typography>
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {sp.features?.tagline}
                      </Typography>
                      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                        {(sp.features?.items || []).map((item) => (
                          <Typography key={item} variant="caption">
                            ✓ {item}
                          </Typography>
                        ))}
                      </Box>
                      <Button
                        variant="contained"
                        color="primary"
                        onClick={() => {
                          setSchoolForm((prev) => ({
                            ...prev,
                            planName: sp.name,
                            maxSeats: sp.features?.seats || 40,
                          }));
                          setSchoolModal(true);
                        }}
                      >
                        Solicitar Licencia Escolar
                      </Button>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </Paper>
          </>
        )}
      </Container>

      <Dialog open={schoolModal} onClose={() => setSchoolModal(false)} maxWidth="sm" fullWidth>
        <Box component="form" onSubmit={handleSchoolInquiry}>
          <DialogTitle fontWeight={800}>Solicitar Licencia Anual para Colegio / Institución</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <Alert severity="info">Plan seleccionado: <strong>{schoolForm.planName}</strong> ({schoolForm.maxSeats} cupos).</Alert>
            <TextField
              size="small"
              label="Nombre del Colegio o Institución"
              required
              value={schoolForm.name}
              onChange={(e) => setSchoolForm((p) => ({ ...p, name: e.target.value }))}
            />
            <Grid container spacing={1.5}>
              <Grid item xs={6}>
                <TextField
                  size="small"
                  fullWidth
                  label="País"
                  value={schoolForm.country}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, country: e.target.value }))}
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  size="small"
                  fullWidth
                  label="Ciudad"
                  value={schoolForm.city}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, city: e.target.value }))}
                />
              </Grid>
            </Grid>
            <TextField
              size="small"
              label="Nombre del Director / Coordinador"
              required
              value={schoolForm.contactName}
              onChange={(e) => setSchoolForm((p) => ({ ...p, contactName: e.target.value }))}
            />
            <TextField
              size="small"
              type="email"
              label="Correo institucional"
              required
              value={schoolForm.contactEmail}
              onChange={(e) => setSchoolForm((p) => ({ ...p, contactEmail: e.target.value }))}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => setSchoolModal(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" color="secondary">
              Enviar Solicitud
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Snackbar open={Boolean(snackbar)} autoHideDuration={4000} onClose={() => setSnackbar('')} message={snackbar} />
    </Box>
  );
};
