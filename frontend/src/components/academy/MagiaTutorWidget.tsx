import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  Link,
  MenuItem,
  Paper,
  Select,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';
import OpenInFullRoundedIcon from '@mui/icons-material/OpenInFullRounded';
import CloseFullscreenRoundedIcon from '@mui/icons-material/CloseFullscreenRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import DeleteSweepRoundedIcon from '@mui/icons-material/DeleteSweepRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import TravelExploreRoundedIcon from '@mui/icons-material/TravelExploreRounded';
import {
  MAGIA_MAX_PROMPT_LENGTH,
  MAGIA_PROVIDERS,
  applyModelSelection,
  applyProviderSelection,
  askMagiaAssistant,
  clampWidgetPosition,
  clampWidgetSize,
  clearMagiaCredentialsAndHistory,
  createDefaultMagiaConfig,
  getExpandedDimensions,
  listGeminiModels,
  loadMagiaConfig,
  loadMagiaHistory,
  loadMagiaWidgetPosition,
  parseMagiaMarkdownBlocks,
  resolveEffectiveModel,
  saveMagiaConfig,
  saveMagiaHistory,
  saveMagiaWidgetPosition,
} from '../../lib/ai/magiaClient';
import type {
  MagiaChatMessage,
  MagiaClientConfig,
  MagiaLessonContext,
  MagiaProviderId,
  MagiaWidgetPosition,
  MagiaWidgetSize,
} from '../../lib/ai/magiaClient';

export interface MagiaTutorWidgetProps {
  lessonKey: string;
  context: MagiaLessonContext;
  externalPrompt?: { id: number; prompt: string } | null;
  controlledOpen?: boolean;
  controlledExpanded?: boolean;
  onOpenChange?: (open: boolean) => void;
  onToggleExpanded?: () => void;
}

type MagiaPanelMode = 'chat' | 'settings' | 'help';

const QUICK_CHIPS = [
  'Explícame este tema paso a paso',
  'Tengo un error en mi circuito/código',
  'Generar código firmware de ejemplo',
  'Explicar cómo probarlo en el simulador',
];

const AVATAR_SIZE: MagiaWidgetSize = { width: 176, height: 62 };
const DRAG_CLICK_THRESHOLD_PX = 5;

function getViewport(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 800 };
  }
  return { width: window.innerWidth, height: window.innerHeight };
}

function getDefaultBottomRightPos(size: MagiaWidgetSize): MagiaWidgetPosition {
  const vp = getViewport();
  return clampWidgetPosition(
    { left: vp.width - size.width - 20, top: vp.height - size.height - 20 },
    size,
    vp,
  );
}

const MerlinAvatarSvg: React.FC<{ size?: number }> = ({ size = 56 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="merlinGlow" cx="32" cy="32" r="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#00F5D4" stopOpacity="0.42" />
        <stop offset="100%" stopColor="#0B132B" stopOpacity="0.96" />
      </radialGradient>
      <linearGradient id="merlinHat" x1="18" y1="6" x2="46" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#6D28D9" />
        <stop offset="100%" stopColor="#0EA5E9" />
      </linearGradient>
    </defs>
    {/* Aura circular */}
    <circle cx="32" cy="32" r="30" fill="url(#merlinGlow)" stroke="#00F5D4" strokeWidth="2.2" />
    {/* Sombrero puntiagudo de Mago Merlín */}
    <path d="M32 6L17 27H47L32 6Z" fill="url(#merlinHat)" stroke="#00F5D4" strokeWidth="1.4" strokeLinejoin="round" />
    <ellipse cx="32" cy="27" rx="19" ry="4.5" fill="#1E1B4B" stroke="#00F5D4" strokeWidth="1.4" />
    {/* Estrella dorada en el sombrero */}
    <path d="M32 13L33.3 16L36.5 16.3L34 18.4L34.8 21.5L32 19.8L29.2 21.5L30 18.4L27.5 16.3L30.7 16L32 13Z" fill="#FACC15" />
    {/* Rostro y gafas luminosas */}
    <circle cx="32" cy="36" r="10.5" fill="#FDE68A" />
    <circle cx="28" cy="35" r="2.2" fill="#0F172A" />
    <circle cx="36" cy="35" r="2.2" fill="#0F172A" />
    <circle cx="28.6" cy="34.4" r="0.7" fill="#00F5D4" />
    <circle cx="36.6" cy="34.4" r="0.7" fill="#00F5D4" />
    {/* Barba blanca clásica de Merlín */}
    <path d="M21 38C21 48 26 55 32 57C38 55 43 48 43 38C39 41 25 41 21 38Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.1" />
    {/* Orbe mágico luminoso */}
    <circle cx="51" cy="44" r="5" fill="#00F5D4" />
    <circle cx="51" cy="44" r="2.4" fill="#FFFFFF" />
  </svg>
);

const SafeChatImage: React.FC<{ src: string; alt: string }> = ({ src, alt }) => {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <Box
      component="img"
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setHidden(true)}
      sx={{
        display: 'block',
        maxWidth: '100%',
        maxHeight: 220,
        objectFit: 'contain',
        borderRadius: 2,
        my: 0.75,
        border: '1px solid rgba(0, 245, 212, 0.25)',
        backgroundColor: 'rgba(15, 23, 42, 0.5)',
      }}
    />
  );
};

const SafeMarkdownMessage: React.FC<{ content: string }> = ({ content }) => {
  const blocks = useMemo(() => parseMagiaMarkdownBlocks(content), [content]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      {blocks.map((block, bIdx) => {
        if (block.type === 'code') {
          return (
            <Box
              key={`code_${bIdx}`}
              component="pre"
              sx={{
                m: 0,
                p: 1.1,
                borderRadius: 1.75,
                backgroundColor: 'rgba(2, 6, 23, 0.88)',
                border: '1px solid rgba(56, 189, 248, 0.28)',
                overflowX: 'auto',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                fontSize: '0.73rem',
                lineHeight: 1.45,
                color: '#E2E8F0',
              }}
            >
              <code>{block.content}</code>
            </Box>
          );
        }

        return (
          <Typography
            key={`p_${bIdx}`}
            component="div"
            variant="body2"
            sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '0.8rem', lineHeight: 1.5 }}
          >
            {block.tokens.map((tok, tIdx) => {
              if (tok.type === 'bold') {
                return <strong key={tIdx}>{tok.value}</strong>;
              }
              if (tok.type === 'code') {
                return (
                  <Box
                    key={tIdx}
                    component="code"
                    sx={{
                      px: 0.5,
                      py: 0.1,
                      borderRadius: 0.75,
                      backgroundColor: 'rgba(2, 6, 23, 0.75)',
                      color: '#67E8F9',
                      fontSize: '0.75rem',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    }}
                  >
                    {tok.value}
                  </Box>
                );
              }
              if (tok.type === 'image') {
                return <SafeChatImage key={tIdx} src={tok.url} alt={tok.alt} />;
              }
              if (tok.type === 'link') {
                return (
                  <Link
                    key={tIdx}
                    href={tok.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ color: '#38BDF8', textDecoration: 'underline' }}
                  >
                    {tok.label}
                  </Link>
                );
              }
              return <React.Fragment key={tIdx}>{tok.value}</React.Fragment>;
            })}
          </Typography>
        );
      })}
    </Box>
  );
};

export const MagiaTutorWidget: React.FC<MagiaTutorWidgetProps> = ({
  lessonKey,
  context,
  externalPrompt,
  controlledOpen,
  controlledExpanded,
  onOpenChange,
  onToggleExpanded,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const [panelMode, setPanelMode] = useState<MagiaPanelMode>('chat');
  const [internalExpanded, setInternalExpanded] = useState(false);

  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const isExpanded = controlledExpanded !== undefined ? controlledExpanded : internalExpanded;

  const setOpen = (next: boolean) => {
    if (onOpenChange) {
      onOpenChange(next);
    } else {
      setInternalOpen(next);
    }
  };

  const [panelSize, setPanelSize] = useState<MagiaWidgetSize>(() =>
    getExpandedDimensions(isExpanded, getViewport()),
  );
  const [avatarPos, setAvatarPos] = useState<MagiaWidgetPosition>(() => {
    const saved = loadMagiaWidgetPosition();
    return saved
      ? clampWidgetPosition(saved, AVATAR_SIZE, getViewport())
      : getDefaultBottomRightPos(AVATAR_SIZE);
  });
  const [windowPos, setWindowPos] = useState<MagiaWidgetPosition>(() => {
    const initialSize = getExpandedDimensions(false, getViewport());
    const saved = loadMagiaWidgetPosition();
    return saved
      ? clampWidgetPosition(saved, initialSize, getViewport())
      : getDefaultBottomRightPos(initialSize);
  });
  const [isDragging, setIsDragging] = useState(false);

  const [config, setConfig] = useState<MagiaClientConfig>(() => loadMagiaConfig());
  const [detectedGeminiModels, setDetectedGeminiModels] = useState<Array<{ id: string; label: string }>>([]);
  const [detectingModels, setDetectingModels] = useState(false);
  const [detectInfoMsg, setDetectInfoMsg] = useState<string | null>(null);
  const [messages, setMessages] = useState<MagiaChatMessage[]>(() => loadMagiaHistory(lessonKey));
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const lastExtIdRef = useRef<number>(0);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    kind: 'avatar' | 'window' | 'resize' | null;
    pointerId: number;
    startX: number;
    startY: number;
    originLeft: number;
    originTop: number;
    originW: number;
    originH: number;
    moved: boolean;
  }>({
    kind: null,
    pointerId: -1,
    startX: 0,
    startY: 0,
    originLeft: 0,
    originTop: 0,
    originW: 380,
    originH: 520,
    moved: false,
  });

  useEffect(() => {
    setMessages(loadMagiaHistory(lessonKey));
    setErrorMsg(null);
  }, [lessonKey]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, panelMode]);

  // Viewport clamping al redimensionar la ventana del navegador
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => {
      const vp = getViewport();
      setAvatarPos((prev) => clampWidgetPosition(prev, AVATAR_SIZE, vp));
      setPanelSize((prevSize) => {
        const clampedSize = clampWidgetSize(prevSize, vp);
        setWindowPos((prevPos) => clampWidgetPosition(prevPos, clampedSize, vp));
        return clampedSize;
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const sendPrompt = async (text: string) => {
    const clean = text.trim().slice(0, MAGIA_MAX_PROMPT_LENGTH);
    if (!clean || sending) return;
    setErrorMsg(null);

    const userMsg: MagiaChatMessage = {
      id: `u_${Date.now().toString(36)}`,
      role: 'user',
      content: clean,
      timestamp: new Date().toISOString(),
    };
    const nextHist = [...messages, userMsg];
    setMessages(nextHist);
    saveMagiaHistory(lessonKey, nextHist);
    setInput('');
    setSending(true);

    const res = await askMagiaAssistant({
      config,
      context,
      history: messages,
      userPrompt: clean,
    });
    setSending(false);

    if (!res.ok) {
      setErrorMsg('error' in res ? res.error : 'No se pudo consultar al asistente.');
      return;
    }

    const botMsg: MagiaChatMessage = {
      id: `a_${Date.now().toString(36)}`,
      role: 'assistant',
      content: res.reply,
      timestamp: new Date().toISOString(),
    };
    const finalHist = [...nextHist, botMsg];
    setMessages(finalHist);
    saveMagiaHistory(lessonKey, finalHist);
  };

  // Permitir que AiFirmwarePracticeCard envíe un reto directamente a MagIA
  useEffect(() => {
    if (!externalPrompt || externalPrompt.id === lastExtIdRef.current) return;
    lastExtIdRef.current = externalPrompt.id;
    setOpen(true);
    setPanelMode('chat');
    void sendPrompt(externalPrompt.prompt);
  }, [externalPrompt]);

  const handleOpenChat = () => {
    const vp = getViewport();
    const clampedSize = clampWidgetSize(panelSize, vp);
    setPanelSize(clampedSize);
    setWindowPos((prev) => clampWidgetPosition(prev, clampedSize, vp));
    setOpen(true);
  };

  const handleToggleExpand = () => {
    const vp = getViewport();
    const nextExpanded = !isExpanded;
    if (onToggleExpanded) {
      onToggleExpanded();
    } else {
      setInternalExpanded(nextExpanded);
    }
    const nextSize = getExpandedDimensions(nextExpanded, vp);
    setPanelSize(nextSize);
    setWindowPos((prev) => clampWidgetPosition(prev, nextSize, vp));
  };

  // Sincronizar tamaño/clamping cuando el estado expandido o abierto cambia desde el contexto global (ej. botón "Chat IA")
  useEffect(() => {
    const vp = getViewport();
    const nextSize = getExpandedDimensions(isExpanded, vp);
    setPanelSize(nextSize);
    setWindowPos((prev) => clampWidgetPosition(prev, nextSize, vp));
  }, [isExpanded]);

  useEffect(() => {
    if (!open) return;
    const vp = getViewport();
    setPanelSize((prevSize) => {
      const clampedSize = clampWidgetSize(prevSize, vp);
      setWindowPos((prevPos) => clampWidgetPosition(prevPos, clampedSize, vp));
      return clampedSize;
    });
  }, [open]);

  // Pointer Events — Avatar arrastrable con umbral de 5px para diferenciar clic vs arrastre
  const handleAvatarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      kind: 'avatar',
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originLeft: avatarPos.left,
      originTop: avatarPos.top,
      originW: AVATAR_SIZE.width,
      originH: AVATAR_SIZE.height,
      moved: false,
    };
  };

  const handleAvatarPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (st.kind !== 'avatar' || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) >= DRAG_CLICK_THRESHOLD_PX) {
      st.moved = true;
      setIsDragging(true);
    }
    if (st.moved) {
      const next = clampWidgetPosition(
        { left: st.originLeft + dx, top: st.originTop + dy },
        AVATAR_SIZE,
        getViewport(),
      );
      setAvatarPos(next);
    }
  };

  const handleAvatarPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (st.kind !== 'avatar' || st.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasDragged = st.moved;
    dragStateRef.current.kind = null;
    setIsDragging(false);

    if (wasDragged) {
      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;
      const finalPos = clampWidgetPosition(
        { left: st.originLeft + dx, top: st.originTop + dy },
        AVATAR_SIZE,
        getViewport(),
      );
      setAvatarPos(finalPos);
      setWindowPos(clampWidgetPosition(finalPos, panelSize, getViewport()));
      saveMagiaWidgetPosition(finalPos);
    } else {
      handleOpenChat();
    }
  };

  // Pointer Events — Arrastrar ventana abierta desde el encabezado (ignorando botones)
  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, [role="button"], input, a')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      kind: 'window',
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originLeft: windowPos.left,
      originTop: windowPos.top,
      originW: panelSize.width,
      originH: panelSize.height,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (st.kind !== 'window' || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    const next = clampWidgetPosition(
      { left: st.originLeft + dx, top: st.originTop + dy },
      panelSize,
      getViewport(),
    );
    setWindowPos(next);
  };

  const handleHeaderPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (st.kind !== 'window' || st.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current.kind = null;
    setIsDragging(false);
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    const finalPos = clampWidgetPosition(
      { left: st.originLeft + dx, top: st.originTop + dy },
      panelSize,
      getViewport(),
    );
    setWindowPos(finalPos);
    setAvatarPos(clampWidgetPosition(finalPos, AVATAR_SIZE, getViewport()));
    saveMagiaWidgetPosition(finalPos);
  };

  // Pointer Events — Redimensionado manual desde la esquina inferior derecha
  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      kind: 'resize',
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originLeft: windowPos.left,
      originTop: windowPos.top,
      originW: panelSize.width,
      originH: panelSize.height,
      moved: false,
    };
  };

  const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (st.kind !== 'resize' || st.pointerId !== e.pointerId) return;
    const vp = getViewport();
    const nextSize = clampWidgetSize(
      {
        width: st.originW + (e.clientX - st.startX),
        height: st.originH + (e.clientY - st.startY),
      },
      vp,
    );
    setPanelSize(nextSize);
    setWindowPos((prev) => clampWidgetPosition(prev, nextSize, vp));
  };

  const handleResizePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (st.kind !== 'resize' || st.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current.kind = null;
  };

  const handleProviderChange = (provider: MagiaProviderId) => {
    const next = applyProviderSelection(config, provider);
    setConfig(next);
    setDetectInfoMsg(null);
    saveMagiaConfig(next);
  };

  const handleModelChange = (model: string) => {
    const extraIds = config.provider === 'gemini' ? detectedGeminiModels.map((m) => m.id) : [];
    const next = applyModelSelection(config, model, extraIds);
    setConfig(next);
    saveMagiaConfig(next);
  };

  const handleUpdateConfig = (patch: Partial<MagiaClientConfig>) => {
    const next = { ...config, ...patch };
    setConfig(next);
    saveMagiaConfig(next);
  };

  const handleDetectGeminiModels = async () => {
    setDetectingModels(true);
    setDetectInfoMsg(null);
    const res = await listGeminiModels(config.apiKey);
    setDetectingModels(false);
    if (!res.ok) {
      setDetectInfoMsg('error' in res ? res.error : 'No se pudieron detectar modelos.');
      return;
    }
    setDetectedGeminiModels(res.models);
    setDetectInfoMsg(`Se detectaron ${res.models.length} modelos compatibles con tu API Key.`);
  };

  const handleClearAll = () => {
    clearMagiaCredentialsAndHistory(lessonKey);
    const resetCfg = createDefaultMagiaConfig();
    setConfig(resetCfg);
    setDetectedGeminiModels([]);
    setDetectInfoMsg(null);
    setMessages([]);
    setErrorMsg(null);
  };

  const providerSpec = MAGIA_PROVIDERS[config.provider];
  const availableModels = useMemo(() => {
    if (config.provider !== 'gemini' || detectedGeminiModels.length === 0) {
      return providerSpec.freeModels;
    }
    const merged = [...providerSpec.freeModels];
    for (const det of detectedGeminiModels) {
      if (!merged.some((m) => m.id === det.id)) {
        merged.push(det);
      }
    }
    return merged;
  }, [config.provider, detectedGeminiModels, providerSpec.freeModels]);

  return (
    <>
      {/* Avatar Flotante Persistente y Arrastrable — Mago Merlín */}
      {!open && (
        <Tooltip title="Clic para abrir MagIA · Arrastra para mover" placement="left" arrow>
          <Box
            role="button"
            tabIndex={0}
            aria-label="Abrir asistente MagIA"
            onPointerDown={handleAvatarPointerDown}
            onPointerMove={handleAvatarPointerMove}
            onPointerUp={handleAvatarPointerUp}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleOpenChat();
              }
            }}
            sx={{
              position: 'fixed',
              left: avatarPos.left,
              top: avatarPos.top,
              zIndex: 1190,
              cursor: isDragging ? 'grabbing' : 'grab',
              touchAction: 'none',
              userSelect: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              pr: 1.5,
              pl: 0.5,
              py: 0.5,
              borderRadius: 99,
              background: 'linear-gradient(135deg, rgba(6,24,36,0.95), rgba(34,14,62,0.95))',
              border: '1.5px solid rgba(0, 245, 212, 0.7)',
              '@keyframes magiaMerlinIdle': {
                '0%, 100%': {
                  transform: 'translateY(0px) scale(1)',
                  boxShadow: '0 0 18px rgba(0, 245, 212, 0.42)',
                },
                '50%': {
                  transform: 'translateY(-4px) scale(1.03)',
                  boxShadow: '0 0 28px rgba(255, 0, 229, 0.55)',
                },
              },
              animation: isDragging ? 'none' : 'magiaMerlinIdle 3.2s ease-in-out infinite',
            }}
          >
            <MerlinAvatarSvg size={50} />
            <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
              <Typography variant="caption" fontWeight={900} sx={{ color: '#00F5D4', display: 'block', lineHeight: 1.1 }}>
                MagIA
              </Typography>
              <Typography variant="caption" sx={{ color: '#CBD5E1', fontSize: '0.67rem' }}>
                ¿Dudas? Pregúntame
              </Typography>
            </Box>
          </Box>
        </Tooltip>
      )}

      {/* Ventana Emergente Interactiva, Arrastrable y Redimensionable de MagIA */}
      {open && (
        <Paper
          elevation={12}
          sx={{
            position: 'fixed',
            left: windowPos.left,
            top: windowPos.top,
            zIndex: 1200,
            width: panelSize.width,
            height: panelSize.height,
            maxWidth: '90vw',
            maxHeight: '88vh',
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 3.5,
            overflow: 'hidden',
            border: '1.5px solid rgba(0, 245, 212, 0.55)',
            backgroundColor: '#07141F',
          }}
        >
          {/* Encabezado arrastrable */}
          <Box
            onPointerDown={handleHeaderPointerDown}
            onPointerMove={handleHeaderPointerMove}
            onPointerUp={handleHeaderPointerUp}
            sx={{
              px: 1.5,
              py: 1.1,
              background: 'linear-gradient(120deg, rgba(0,245,212,0.16), rgba(109,40,217,0.28))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              cursor: isDragging ? 'grabbing' : 'grab',
              touchAction: 'none',
              userSelect: 'none',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
              <MerlinAvatarSvg size={36} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle2" fontWeight={900} sx={{ color: '#F8FAFC', lineHeight: 1.1 }} noWrap>
                  MagIA · Tutor Mago Merlín
                </Typography>
                <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.68rem', display: 'block' }} noWrap>
                  {providerSpec.id.toUpperCase()} · {resolveEffectiveModel(config).slice(0, 28)}
                </Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 0.25, flexShrink: 0 }}>
              <Tooltip title="¿Cómo configurar tu IA? (Ayuda)">
                <IconButton
                  size="small"
                  aria-label="Ayuda de configuración MagIA"
                  color={panelMode === 'help' ? 'secondary' : 'primary'}
                  onClick={() => setPanelMode((m) => (m === 'help' ? 'chat' : 'help'))}
                >
                  <HelpOutlineRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Configurar proveedor, modelo gratuito y API Key (BYOK)">
                <IconButton
                  size="small"
                  aria-label="Configuración de MagIA"
                  color={panelMode === 'settings' ? 'secondary' : 'primary'}
                  onClick={() => setPanelMode((m) => (m === 'settings' ? 'chat' : 'settings'))}
                >
                  <SettingsRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title={isExpanded ? 'Contraer ventana' : 'Expandir ventana'}>
                <IconButton
                  size="small"
                  aria-label={isExpanded ? 'Contraer ventana MagIA' : 'Expandir ventana MagIA'}
                  color="primary"
                  onClick={handleToggleExpand}
                >
                  {isExpanded ? (
                    <CloseFullscreenRoundedIcon fontSize="small" />
                  ) : (
                    <OpenInFullRoundedIcon fontSize="small" />
                  )}
                </IconButton>
              </Tooltip>
              <IconButton size="small" onClick={() => setOpen(false)} aria-label="Cerrar MagIA">
                <CloseRoundedIcon fontSize="small" />
              </IconButton>
            </Box>
          </Box>

          <Divider />

          {/* Vista de Ayuda (?): ¿Cómo configurar tu IA? */}
          {panelMode === 'help' && (
            <Box sx={{ p: 2, flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1.4 }}>
              <Typography variant="subtitle2" fontWeight={900} sx={{ color: '#00F5D4' }}>
                🧙‍♂️ ¿Cómo configurar tu IA?
              </Typography>

              <Box
                sx={{
                  p: 1.3,
                  borderRadius: 2,
                  backgroundColor: 'rgba(0, 245, 212, 0.08)',
                  border: '1px solid rgba(0, 245, 212, 0.35)',
                }}
              >
                <Typography variant="caption" fontWeight={800} sx={{ color: '#00F5D4', display: 'block', mb: 0.4 }}>
                  1. Plan Gratuito ($0 — Recomendado para estudiantes)
                </Typography>
                <Typography variant="caption" sx={{ color: '#E2E8F0', lineHeight: 1.45, display: 'block' }}>
                  Obtén una API Key gratis en <strong>Google AI Studio</strong> (o en <strong>Groq</strong> / <strong>OpenRouter</strong>), pégala en <strong>Configuración (⚙️)</strong> y elige <code>gemini-flash-lite-latest</code>.
                </Typography>
              </Box>

              <Box
                sx={{
                  p: 1.3,
                  borderRadius: 2,
                  backgroundColor: 'rgba(56, 189, 248, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                }}
              >
                <Typography variant="caption" fontWeight={800} sx={{ color: '#38BDF8', display: 'block', mb: 0.4 }}>
                  2. Plan de Pago por Uso (Modelos Pro / Sin saturación)
                </Typography>
                <Typography variant="caption" sx={{ color: '#E2E8F0', lineHeight: 1.45, display: 'block' }}>
                  Si necesitas modelos avanzados (por ejemplo <code>gemini-pro-latest</code>) sin límites de saturación, activa la facturación <em>pago por uso</em> en la consola API de tu proveedor.
                </Typography>
              </Box>

              <Alert severity="warning" sx={{ py: 0.5, fontSize: '0.74rem' }}>
                <strong>Importante sobre suscripciones:</strong> las suscripciones mensuales de apps (como <em>Google AI Pro</em> o <em>ChatGPT Plus</em>) <strong>no incluyen acceso por API</strong>. Para MagIA siempre se usa una API Key de la consola de desarrolladores (gratuita o de pago por uso).
              </Alert>

              <Box
                sx={{
                  p: 1.3,
                  borderRadius: 2,
                  backgroundColor: 'rgba(30, 41, 59, 0.85)',
                  border: '1px solid rgba(148, 163, 184, 0.3)',
                }}
              >
                <Typography variant="caption" fontWeight={800} sx={{ color: '#FACC15', display: 'block', mb: 0.4 }}>
                  🛠️ Solución rápida
                </Typography>
                <Typography variant="caption" sx={{ color: '#CBD5E1', lineHeight: 1.5, display: 'block' }}>
                  • Si sale <strong>Error 503</strong> (alta demanda): cambia al modelo <code>gemini-flash-lite-latest</code>.<br />
                  • Si sale <strong>Error 404</strong>: entra a Configuración y pulsa <strong>«Detectar modelos»</strong>.<br />
                  • Privacidad: tu API Key <strong>solo se guarda localmente en tu navegador</strong> (<code>localStorage</code>) y jamás se envía a nuestro servidor.
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, pt: 0.5 }}>
                <Button size="small" variant="outlined" onClick={() => setPanelMode('chat')}>
                  Volver al chat
                </Button>
                <Button size="small" variant="contained" onClick={() => setPanelMode('settings')}>
                  Ir a Configuración
                </Button>
              </Box>
            </Box>
          )}

          {/* Panel de Configuración BYOK (100% Cliente) */}
          {panelMode === 'settings' && (
            <Box sx={{ p: 2, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 1.4, overflowY: 'auto' }}>
              <Alert severity="info" sx={{ py: 0.5, fontSize: '0.75rem' }}>
                <strong>Modo 100% Navegador (Costo $0):</strong> tu clave nunca se envía a nuestro servidor; se guarda solo en tu <code>localStorage</code>.
              </Alert>

              <FormControl fullWidth size="small">
                <InputLabel id="magia-provider-select-label">Proveedor IA</InputLabel>
                <Select
                  labelId="magia-provider-select-label"
                  label="Proveedor IA"
                  value={config.provider}
                  onChange={(e) => handleProviderChange(e.target.value as MagiaProviderId)}
                  MenuProps={{ sx: { zIndex: 10000 } }}
                >
                  {Object.values(MAGIA_PROVIDERS).map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl fullWidth size="small">
                <InputLabel id="magia-model-select-label">Modelo Gratuito Sugerido</InputLabel>
                <Select
                  labelId="magia-model-select-label"
                  label="Modelo Gratuito Sugerido"
                  value={
                    availableModels.some((m) => m.id === config.model)
                      ? config.model
                      : providerSpec.defaultModel
                  }
                  onChange={(e) => handleModelChange(e.target.value)}
                  MenuProps={{ sx: { zIndex: 10000 } }}
                >
                  {availableModels.map((m) => (
                    <MenuItem key={m.id} value={m.id}>
                      {m.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {config.provider === 'gemini' && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.6 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={detectingModels ? <CircularProgress size={14} /> : <TravelExploreRoundedIcon />}
                    disabled={detectingModels || !config.apiKey.trim()}
                    onClick={() => void handleDetectGeminiModels()}
                  >
                    {detectingModels ? 'Detectando modelos...' : 'Detectar modelos'}
                  </Button>
                  {detectInfoMsg && (
                    <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.72rem' }}>
                      {detectInfoMsg}
                    </Typography>
                  )}
                </Box>
              )}

              <TextField
                size="small"
                label="Modelo personalizado (opcional)"
                value={config.customModel}
                onChange={(e) => handleUpdateConfig({ customModel: e.target.value })}
                placeholder="Dejar vacío para usar el sugerido"
              />

              {providerSpec.requiresKey ? (
                <Box>
                  <TextField
                    size="small"
                    fullWidth
                    type="password"
                    label="Tu API Key (BYOK)"
                    value={config.apiKey}
                    onChange={(e) => handleUpdateConfig({ apiKey: e.target.value })}
                    placeholder="Pega aquí tu API Key gratuita"
                  />
                  <Link
                    href={providerSpec.keyHelpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="caption"
                    sx={{ display: 'inline-block', mt: 0.5 }}
                  >
                    ↗ {providerSpec.keyHelpLabel}
                  </Link>
                </Box>
              ) : (
                <TextField
                  size="small"
                  fullWidth
                  label="Endpoint Local Ollama"
                  value={config.ollamaUrl}
                  onChange={(e) => handleUpdateConfig({ ollamaUrl: e.target.value })}
                />
              )}

              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, pt: 0.5 }}>
                <Button
                  size="small"
                  color="error"
                  variant="outlined"
                  startIcon={<DeleteSweepRoundedIcon />}
                  onClick={handleClearAll}
                >
                  Borrar clave e historial
                </Button>
                <Button size="small" variant="contained" onClick={() => setPanelMode('chat')}>
                  Listo
                </Button>
              </Box>
            </Box>
          )}

          {/* Vista principal del Chat */}
          {panelMode === 'chat' && (
            <>
              {/* Contexto activo + Chips rápidos */}
              <Box sx={{ px: 1.75, py: 1, backgroundColor: 'rgba(15, 23, 42, 0.7)' }}>
                <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', mb: 0.75 }} noWrap>
                  Contexto activo: <strong style={{ color: '#00F5D4' }}>{context.lessonTitle}</strong>
                </Typography>
                <Box sx={{ display: 'flex', gap: 0.6, flexWrap: 'wrap' }}>
                  {QUICK_CHIPS.map((q) => (
                    <Chip
                      key={q}
                      size="small"
                      clickable
                      icon={<AutoAwesomeRoundedIcon sx={{ fontSize: '13px !important' }} />}
                      label={q}
                      onClick={() => void sendPrompt(q)}
                      sx={{
                        fontSize: '0.67rem',
                        height: 23,
                        backgroundColor: 'rgba(0, 245, 212, 0.1)',
                        border: '1px solid rgba(0, 245, 212, 0.3)',
                        color: '#E2E8F0',
                      }}
                    />
                  ))}
                </Box>
              </Box>

              {/* Conversación con scroll fluido */}
              <Box sx={{ p: 1.75, flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {messages.length === 0 && (
                  <Alert severity="info" sx={{ fontSize: '0.76rem' }}>
                    ¡Hola! Soy <strong>MagIA</strong> 🧙‍♂️. Pregúntame sobre <strong>{context.lessonTitle}</strong> o pulsa uno de los accesos rápidos. Si aún no tienes API Key gratuita, pulsa <strong>?</strong> o <strong>⚙️</strong> arriba.
                  </Alert>
                )}
                {messages.map((m) => (
                  <Box
                    key={m.id}
                    sx={{
                      alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                      maxWidth: '90%',
                      px: 1.4,
                      py: 1,
                      borderRadius: 2.5,
                      backgroundColor:
                        m.role === 'user' ? 'rgba(0, 245, 212, 0.18)' : 'rgba(30, 41, 59, 0.9)',
                      border: '1px solid',
                      borderColor:
                        m.role === 'user' ? 'rgba(0, 245, 212, 0.45)' : 'rgba(100, 116, 139, 0.4)',
                    }}
                  >
                    {m.role === 'assistant' ? (
                      <SafeMarkdownMessage content={m.content} />
                    ) : (
                      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', fontSize: '0.8rem', lineHeight: 1.5 }}>
                        {m.content}
                      </Typography>
                    )}
                  </Box>
                ))}
                {sending && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: '#00F5D4' }}>
                    <CircularProgress size={16} color="primary" />
                    <Typography variant="caption">MagIA está pensando...</Typography>
                  </Box>
                )}
                {errorMsg && (
                  <Alert severity="warning" sx={{ fontSize: '0.75rem' }} onClose={() => setErrorMsg(null)}>
                    {errorMsg}
                  </Alert>
                )}
                <div ref={listEndRef} />
              </Box>

              <Divider />

              {/* Entrada de texto */}
              <Box
                component="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendPrompt(input);
                }}
                sx={{ p: 1.15, pr: 2.25, display: 'flex', gap: 1, alignItems: 'center' }}
              >
                <TextField
                  size="small"
                  fullWidth
                  inputProps={{ maxLength: MAGIA_MAX_PROMPT_LENGTH }}
                  placeholder="Escribe tu duda sobre el tema o firmware..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={sending}
                />
                <IconButton type="submit" color="primary" disabled={sending || !input.trim()} aria-label="Enviar">
                  <SendRoundedIcon />
                </IconButton>
              </Box>
            </>
          )}

          {/* Tirador discreto de redimensionado manual (esquina inferior derecha) */}
          <Box
            role="separator"
            aria-label="Redimensionar ventana MagIA"
            onPointerDown={handleResizePointerDown}
            onPointerMove={handleResizePointerMove}
            onPointerUp={handleResizePointerUp}
            sx={{
              position: 'absolute',
              right: 2,
              bottom: 2,
              width: 16,
              height: 16,
              cursor: 'nwse-resize',
              touchAction: 'none',
              opacity: 0.65,
              '&:hover': { opacity: 1 },
              background:
                'linear-gradient(135deg, transparent 45%, rgba(0,245,212,0.55) 45%, rgba(0,245,212,0.55) 55%, transparent 55%, transparent 72%, rgba(0,245,212,0.85) 72%, rgba(0,245,212,0.85) 82%, transparent 82%)',
            }}
          />
        </Paper>
      )}
    </>
  );
};
