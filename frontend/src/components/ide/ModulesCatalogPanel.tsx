import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  IconButton,
  InputAdornment,
  Paper,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import AddCircleOutlineRoundedIcon from '@mui/icons-material/AddCircleOutlineRounded';
import WidgetsRoundedIcon from '@mui/icons-material/WidgetsRounded';
import {
  MODULE_CATEGORY_ORDER,
  MODULE_CATEGORY_SHORT_LABELS,
} from '../../lib/hardwareModules';
import type { HardwareModuleCategory, HardwareModuleSpec } from '../../lib/hardwareModules';

interface ModulesCatalogPanelProps {
  modules: HardwareModuleSpec[];
  onInspectDatasheet: (mod: HardwareModuleSpec) => void;
  onInsertBlock?: (blockType: string, mod: HardwareModuleSpec) => void;
  onClose?: () => void;
}

export const ModulesCatalogPanel: React.FC<ModulesCatalogPanelProps> = ({
  modules,
  onInspectDatasheet,
  onInsertBlock,
  onClose,
}) => {
  const [activeCat, setActiveCat] = useState<'ALL' | HardwareModuleCategory>('ALL');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return modules.filter((m) => {
      if (activeCat !== 'ALL' && m.category !== activeCat) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.shortLabel.toLowerCase().includes(q) ||
        m.interfaceType.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
      );
    });
  }, [modules, activeCat, query]);

  return (
    <Paper
      sx={{
        borderRadius: 3,
        border: '1px solid rgba(0, 245, 212, 0.35)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        height: '100%',
        backgroundColor: '#041E20',
        color: '#E2E8F0',
      }}
    >
      <Box
        sx={{
          px: 2,
          py: 1.25,
          borderBottom: '1px solid rgba(0, 245, 212, 0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          <WidgetsRoundedIcon sx={{ color: '#00F5D4', fontSize: 20 }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" fontWeight={800} noWrap color="#FFFFFF">
              Catálogo Comercial ({modules.length} módulos)
            </Typography>
            <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }} noWrap>
              8 categorías · Fichas técnicas, ventajas y desventajas
            </Typography>
          </Box>
        </Box>
        {onClose && (
          <IconButton size="small" onClick={onClose} sx={{ color: '#94A3B8' }}>
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        )}
      </Box>

      <Box sx={{ px: 1.5, pt: 1.25, pb: 0.75, borderBottom: '1px solid rgba(0, 245, 212, 0.12)' }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Buscar DHT22, L298N, LoRa, Buck, ADS1115..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon sx={{ fontSize: 18, color: '#00F5D4' }} />
              </InputAdornment>
            ),
            sx: {
              bgcolor: 'rgba(2, 20, 22, 0.85)',
              color: '#F8FAFC',
              fontSize: '0.8rem',
            },
          }}
        />
        <Tabs
          value={activeCat}
          onChange={(_, val: 'ALL' | HardwareModuleCategory) => setActiveCat(val)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            mt: 0.5,
            minHeight: 30,
            '& .MuiTab-root': {
              minHeight: 30,
              py: 0.4,
              px: 1,
              fontSize: '0.68rem',
              fontWeight: 700,
              color: '#94A3B8',
            },
            '& .Mui-selected': { color: '#00F5D4' },
          }}
        >
          <Tab value="ALL" label="Todos" />
          {MODULE_CATEGORY_ORDER.map((cat) => (
            <Tab key={cat} value={cat} label={MODULE_CATEGORY_SHORT_LABELS[cat]} />
          ))}
        </Tabs>
      </Box>

      <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 1.25, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {filtered.length === 0 ? (
          <Typography variant="caption" sx={{ color: '#94A3B8', textAlign: 'center', py: 3 }}>
            No se encontraron módulos con ese criterio.
          </Typography>
        ) : (
          filtered.map((mod) => {
            const firstBlock = mod.associatedBlockTypes[0];
            return (
              <Box
                key={mod.id}
                sx={{
                  p: 1.15,
                  borderRadius: 2,
                  bgcolor: 'rgba(2, 20, 22, 0.82)',
                  border: `1px solid ${mod.color}55`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0.65,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                    <span>{mod.badgeIcon}</span>
                    <Typography variant="caption" fontWeight={800} sx={{ color: '#FFFFFF' }} noWrap>
                      {mod.shortLabel}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={mod.voltage}
                    sx={{
                      height: 18,
                      fontSize: '0.64rem',
                      bgcolor: `${mod.color}22`,
                      color: mod.color,
                      fontWeight: 700,
                    }}
                  />
                </Box>

                <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.7rem', lineHeight: 1.35 }}>
                  {mod.interfaceType} · {mod.advantages[0] || mod.description}
                </Typography>

                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.75, mt: 0.25 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<InfoOutlinedIcon sx={{ fontSize: 15 }} />}
                    onClick={() => onInspectDatasheet(mod)}
                    sx={{
                      py: 0.25,
                      px: 1,
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      color: '#00F5D4',
                      borderColor: 'rgba(0,245,212,0.45)',
                    }}
                  >
                    Ficha Técnica
                  </Button>

                  {firstBlock && onInsertBlock && (
                    <Tooltip title="Añadir bloque de este módulo directamente al lienzo">
                      <Button
                        size="small"
                        variant="contained"
                        color="primary"
                        startIcon={<AddCircleOutlineRoundedIcon sx={{ fontSize: 15 }} />}
                        onClick={() => onInsertBlock(firstBlock, mod)}
                        sx={{ py: 0.25, px: 1, fontSize: '0.7rem', fontWeight: 700 }}
                      >
                        + Bloque
                      </Button>
                    </Tooltip>
                  )}
                </Box>
              </Box>
            );
          })
        )}
      </Box>
    </Paper>
  );
};
