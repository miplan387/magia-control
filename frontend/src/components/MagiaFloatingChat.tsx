import React, { useEffect, useRef, useState } from 'react';
import {
  Avatar,
  Box,
  Chip,
  CircularProgress,
  Fab,
  IconButton,
  Paper,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import EngineeringRoundedIcon from '@mui/icons-material/EngineeringRounded';
import OpenInFullRoundedIcon from '@mui/icons-material/OpenInFullRounded';
import { useLocation, useNavigate } from 'react-router-dom';
import { aiApi } from '../lib/api';
import type { ChatMessageItem } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export const MagiaFloatingChat: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const endRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'tutor' | 'agent'>('tutor');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [lastCached, setLastCached] = useState(false);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);

  const readActiveContext = () => {
    try {
      const raw = sessionStorage.getItem('magia_active_context');
      if (!raw) return null;
      return JSON.parse(raw) as {
        source?: string;
        projectId?: string;
        boardType?: string;
        codeData?: string;
        schematicSummary?: string;
        courseTitle?: string;
        lessonTitle?: string;
        labType?: string;
      };
    } catch {
      return null;
    }
  };

  const activeCtx = readActiveContext();
  const projectId =
    new URLSearchParams(location.search).get('projectId') ||
    (location.pathname.startsWith('/blocks') || location.pathname.startsWith('/schematics')
      ? activeCtx?.projectId
      : undefined);
  const activeLessonLabel =
    location.pathname.startsWith('/cursos/') && activeCtx?.lessonTitle
      ? `${activeCtx.courseTitle || 'Curso'} · ${activeCtx.lessonTitle}`
      : undefined;

  useEffect(() => {
    if (!open || !isAuthenticated) return;
    aiApi
      .getHistory(projectId)
      .then((hist) => setMessages(hist.slice(-20)))
      .catch(() => {});
  }, [open, isAuthenticated, projectId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  if (!isAuthenticated || location.pathname === '/chat-ia') {
    return null;
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput('');
    setSending(true);
    try {
      const ctxNow = readActiveContext();
      const res = await aiApi.chat({
        message: text,
        mode,
        projectId,
        context: {
          boardType: ctxNow?.boardType,
          codeData: projectId ? ctxNow?.codeData : undefined,
          schematicSummary: projectId ? ctxNow?.schematicSummary : undefined,
          lessonContext: activeLessonLabel,
        },
      });
      setLastCached(Boolean(res.cached));
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
    } catch {
      // ignore
    } finally {
      setSending(false);
    }
  };

  return (
    <Box sx={{ position: 'fixed', bottom: 24, right: 24, zIndex: 1300 }}>
      {open ? (
        <Paper
          elevation={12}
          sx={{
            width: { xs: 'calc(100vw - 32px)', sm: 380 },
            height: 500,
            borderRadius: 4,
            border: '1px solid rgba(255, 0, 229, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 16px 48px rgba(0, 0, 0, 0.55)',
          }}
        >
          {/* Cabecera MagIA */}
          <Box
            sx={{
              p: 1.75,
              background: 'linear-gradient(135deg, #042F2E 0%, #2D0C44 100%)',
              color: '#F0FDFB',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(0, 245, 212, 0.25)',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <Avatar
                sx={{
                  width: 36,
                  height: 36,
                  background: 'linear-gradient(135deg, #00F5D4 0%, #FF00E5 100%)',
                  color: '#02181B',
                }}
              >
                <AutoAwesomeRoundedIcon fontSize="small" />
              </Avatar>
              <Box>
                <Typography variant="subtitle2" fontWeight={800}>
                  MagIA-Control · Asistente IA
                </Typography>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                  {mode === 'tutor' ? 'Modo Tutor (Educativo)' : 'Modo Agente (Profesional)'}
                </Typography>
              </Box>
            </Box>

            <Box>
              <Tooltip title="Abrir en pantalla completa">
                <IconButton size="small" sx={{ color: '#00D4FF' }} onClick={() => navigate('/chat-ia')}>
                  <OpenInFullRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <IconButton size="small" sx={{ color: '#FFFFFF' }} onClick={() => setOpen(false)}>
                <CloseRoundedIcon fontSize="small" />
              </IconButton>
            </Box>
          </Box>

          {/* Selector de Modo Tutor / Agente */}
          <Box sx={{ px: 1.5, py: 1, borderBottom: '1px solid', borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={mode}
              onChange={(_, v) => v && setMode(v)}
              color="secondary"
            >
              <ToggleButton value="tutor" sx={{ py: 0.4, fontSize: '0.75rem' }}>
                <SchoolRoundedIcon sx={{ fontSize: 15, mr: 0.5 }} /> Tutor
              </ToggleButton>
              <ToggleButton value="agent" sx={{ py: 0.4, fontSize: '0.75rem' }}>
                <EngineeringRoundedIcon sx={{ fontSize: 15, mr: 0.5 }} /> Agente
              </ToggleButton>
            </ToggleButtonGroup>
            <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
              {activeLessonLabel && (
                <Chip label="Lección activa" size="small" color="secondary" variant="outlined" />
              )}
              {!activeLessonLabel && projectId && (
                <Chip label="Contexto Proyecto" size="small" color="primary" variant="outlined" />
              )}
              {lastCached && (
                <Chip label="⚡ Caché" size="small" color="success" variant="outlined" />
              )}
            </Box>
          </Box>

          {/* Mensajes */}
          <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            {messages.length === 0 && (
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                <Typography variant="caption" color="text.secondary">
                  ✨ ¡Hola! Soy <strong>MagIA</strong>. Cambia entre <strong>Modo Tutor</strong>{' '}
                  (pistas y explicaciones pacientes) o <strong>Modo Agente</strong> (código y
                  depuración directa). ¿En qué proyecto trabajamos hoy?
                </Typography>
              </Paper>
            )}
            {messages.map((m) => (
              <Box
                key={m.id}
                sx={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '86%',
                  p: 1.25,
                  borderRadius: 2.5,
                  backgroundColor:
                    m.role === 'user'
                      ? 'primary.main'
                      : 'rgba(255, 0, 229, 0.1)',
                  color: m.role === 'user' ? 'primary.contrastText' : 'text.primary',
                  border: m.role === 'assistant' ? '1px solid rgba(255, 0, 229, 0.25)' : 'none',
                  whiteSpace: 'pre-wrap',
                }}
              >
                <Typography variant="caption" sx={{ fontSize: '0.8rem', lineHeight: 1.5 }}>
                  {m.content}
                </Typography>
              </Box>
            ))}
            {sending && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CircularProgress size={16} color="secondary" />
                <Typography variant="caption" color="text.secondary">
                  MagIA está pensando...
                </Typography>
              </Box>
            )}
            <div ref={endRef} />
          </Box>

          {/* Input */}
          <Box
            component="form"
            onSubmit={handleSend}
            sx={{ p: 1.25, borderTop: '1px solid', borderColor: 'divider', display: 'flex', gap: 1 }}
          >
            <TextField
              size="small"
              fullWidth
              placeholder="Pregúntale a MagIA..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <IconButton type="submit" color="secondary" disabled={sending}>
              <SendRoundedIcon />
            </IconButton>
          </Box>
        </Paper>
      ) : (
        <Tooltip title="Abrir Asistente IA MagIA-Control (Tutor / Agente)">
          <Fab
            className="magia-fab-pulse"
            color="secondary"
            onClick={() => setOpen(true)}
            sx={{
              background: 'linear-gradient(135deg, #00F5D4 0%, #FF00E5 100%)',
              color: '#02181B',
              border: '2px solid #00F5D4',
              transition: 'all 0.25s ease',
              '&:hover': {
                transform: 'scale(1.08) translateY(-2px)',
                borderColor: '#FF00E5',
              },
            }}
          >
            <AutoAwesomeRoundedIcon />
          </Fab>
        </Tooltip>
      )}
    </Box>
  );
};
