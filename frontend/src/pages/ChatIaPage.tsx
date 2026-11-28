import React, { useEffect, useRef, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import EngineeringRoundedIcon from '@mui/icons-material/EngineeringRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import { useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { aiApi, projectsApi } from '../lib/api';
import type { ChatMessageItem, Project } from '../lib/api';
import { buildSchematicSummary } from '../lib/projectSync';

const QUICK_PROMPTS = [
  '¿Cómo protejo un LED con resistencia en mi ESP32?',
  'Explícame cómo funciona mi simulación actual paso a paso',
  'Genera código Wi-Fi WebSockets no bloqueante para controlar pines',
  '¿Cómo diseño una carcasa 3D en PLA sin usar cartón?',
];

export const ChatIaPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const endRef = useRef<HTMLDivElement | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(searchParams.get('projectId') || '');
  const [mode, setMode] = useState<'tutor' | 'agent'>('tutor');
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState(searchParams.get('prompt') || '');
  const [sending, setSending] = useState(false);
  const [lastProvider, setLastProvider] = useState<string>('');

  const activeProject = projects.find((p) => p.id === selectedProjectId) || null;

  useEffect(() => {
    projectsApi.list().then(setProjects).catch(() => {});
  }, []);

  useEffect(() => {
    aiApi
      .getHistory(selectedProjectId || undefined)
      .then(setMessages)
      .catch(() => {});
  }, [selectedProjectId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text || sending) return;
    setInput('');
    setSending(true);
    try {
      const res = await aiApi.chat({
        message: text,
        mode,
        projectId: selectedProjectId || undefined,
        context: activeProject
          ? {
              boardType: activeProject.boardType,
              codeData: activeProject.codeData || undefined,
              schematicSummary: buildSchematicSummary(activeProject.schematicData) || undefined,
            }
          : undefined,
      });
      setLastProvider(res.cached ? '⚡ Respuesta optimizada (Caché)' : `Motor: ${res.provider}`);
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    await aiApi.clearHistory(selectedProjectId || undefined);
    setMessages([]);
  };

  return (
    <DashboardLayout title="Asistente IA MagIA">
      <Paper
        sx={{
          borderRadius: 4,
          border: '1px solid rgba(255, 0, 229, 0.35)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          height: 'calc(100vh - 150px)',
          minHeight: 560,
        }}
      >
        {/* Cabecera */}
        <Box
          sx={{
            p: 2.5,
            borderBottom: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Avatar
              sx={{
                width: 48,
                height: 48,
                background: 'linear-gradient(135deg, #00D4FF 0%, #FF00E5 100%)',
                color: '#0A1128',
              }}
            >
              <AutoAwesomeRoundedIcon />
            </Avatar>
            <Box>
              <Typography variant="h6" fontWeight={800}>
                MagIA — Tu Asistente Mágico de Electrónica e IA
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {mode === 'tutor'
                  ? 'Modo Tutor: paciente, educativo, hace preguntas y da pistas para estudiantes.'
                  : 'Modo Agente: técnico y autónomo, genera firmware, depura y optimiza.'}
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            <FormControl size="small" sx={{ minWidth: 190 }}>
              <InputLabel>Contexto de Proyecto</InputLabel>
              <Select
                value={selectedProjectId}
                label="Contexto de Proyecto"
                onChange={(e) => setSelectedProjectId(e.target.value)}
              >
                <MenuItem value="">General (sin proyecto)</MenuItem>
                {projects.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name} ({p.boardType})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <ToggleButtonGroup
              size="small"
              exclusive
              value={mode}
              onChange={(_, v) => v && setMode(v)}
              color="secondary"
            >
              <ToggleButton value="tutor">
                <SchoolRoundedIcon sx={{ fontSize: 18, mr: 0.5 }} /> Modo Tutor
              </ToggleButton>
              <ToggleButton value="agent">
                <EngineeringRoundedIcon sx={{ fontSize: 18, mr: 0.5 }} /> Modo Agente
              </ToggleButton>
            </ToggleButtonGroup>

            <Button size="small" color="error" startIcon={<DeleteOutlineRoundedIcon />} onClick={handleClear}>
              Limpiar
            </Button>
            {lastProvider && (
              <Chip label={lastProvider} size="small" color="primary" variant="outlined" />
            )}
          </Box>
        </Box>

        {/* Historial */}
        <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {messages.length === 0 && (
            <Box sx={{ textAlign: 'center', my: 'auto' }}>
              <Typography variant="h6" fontWeight={800} gutterBottom>
                ¿Qué vamos a diseñar o depurar hoy?
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1, mt: 2 }}>
                {QUICK_PROMPTS.map((q) => (
                  <Chip key={q} label={q} clickable variant="outlined" color="primary" onClick={() => sendMessage(q)} />
                ))}
              </Box>
            </Box>
          )}

          {messages.map((m) => (
            <Box
              key={m.id}
              sx={{
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '78%',
                p: 2,
                borderRadius: 3,
                backgroundColor:
                  m.role === 'user' ? 'primary.main' : 'rgba(255, 0, 229, 0.09)',
                color: m.role === 'user' ? 'primary.contrastText' : 'text.primary',
                border: m.role === 'assistant' ? '1px solid rgba(255, 0, 229, 0.25)' : 'none',
                whiteSpace: 'pre-wrap',
              }}
            >
              <Typography variant="caption" fontWeight={800} display="block" sx={{ mb: 0.5, opacity: 0.8 }}>
                {m.role === 'user' ? 'Tú' : `MagIA (${m.mode === 'tutor' ? 'Tutor' : 'Agente'})`}
              </Typography>
              <Typography variant="body2" sx={{ lineHeight: 1.65 }}>
                {m.content}
              </Typography>
            </Box>
          ))}
          {sending && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CircularProgress size={18} color="secondary" />
              <Typography variant="body2" color="text.secondary">
                MagIA está analizando tu consulta...
              </Typography>
            </Box>
          )}
          <div ref={endRef} />
        </Box>

        {/* Barra de entrada */}
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider', display: 'flex', gap: 1.5 }}
        >
          <TextField
            fullWidth
            size="small"
            placeholder={
              mode === 'tutor'
                ? 'Hazle una pregunta a MagIA Tutor sobre tu circuito o tarea...'
                : 'Pídele a MagIA Agente que genere código, depure o optimice...'
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <Button type="submit" variant="contained" color="secondary" disabled={sending} endIcon={<SendRoundedIcon />}>
            Enviar
          </Button>
        </Box>
      </Paper>
    </DashboardLayout>
  );
};
