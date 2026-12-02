import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Chip,
  LinearProgress,
  Paper,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import OndemandVideoRoundedIcon from '@mui/icons-material/OndemandVideoRounded';
import PlayCircleOutlineRoundedIcon from '@mui/icons-material/PlayCircleOutlineRounded';
import {
  VIDEO_COMPLETION_THRESHOLD,
  accumulateWatchedVideoSeconds,
  parseVideoSource,
} from '../../lib/academy/evaluationEngine';

export interface LessonVideoPlayerProps {
  videoSource: string;
  required?: boolean;
  requireFullFinish?: boolean;
  completed: boolean;
  onVideoCompleted: () => void;
}

interface YTPlayerLike {
  getCurrentTime?: () => number;
  getDuration?: () => number;
  getPlayerState?: () => number;
  destroy?: () => void;
}

interface YTGlobalLike {
  Player?: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      host?: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onStateChange?: (e: { data: number }) => void;
        onError?: () => void;
      };
    },
  ) => YTPlayerLike;
}

export const LessonVideoPlayer: React.FC<LessonVideoPlayerProps> = ({
  videoSource,
  required = true,
  requireFullFinish = false,
  completed,
  onVideoCompleted,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const parsed = useMemo(() => parseVideoSource(videoSource), [videoSource]);
  const completionRatioTarget = requireFullFinish ? 0.92 : VIDEO_COMPLETION_THRESHOLD;

  const [watchedPct, setWatchedPct] = useState<number>(completed ? 100 : 0);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [ytFallbackIframe, setYtFallbackIframe] = useState<boolean>(false);

  const watchedSecRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const completedRef = useRef<boolean>(completed);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    completedRef.current = completed;
    if (completed) {
      setWatchedPct(100);
    }
  }, [completed]);

  useEffect(() => {
    watchedSecRef.current = 0;
    lastTimeRef.current = 0;
    setWatchedPct(completed ? 100 : 0);
    setVideoError(null);
    setYtFallbackIframe(false);
  }, [videoSource, completed]);

  const markCompletedOnce = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setWatchedPct(100);
    onVideoCompleted();
  };

  // Seguimiento YouTube IFrame API (cuando el origen es YouTube)
  useEffect(() => {
    if (parsed.kind !== 'youtube' || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    let cancelled = false;
    let player: YTPlayerLike | null = null;
    let pollTimer: number | null = null;

    const initPlayer = () => {
      if (cancelled || !ytContainerRef.current) return;
      const win = window as unknown as { YT?: YTGlobalLike };
      if (!win.YT?.Player) {
        setYtFallbackIframe(true);
        return;
      }
      try {
        player = new win.YT.Player(ytContainerRef.current, {
          videoId: parsed.videoId,
          host: 'https://www.youtube-nocookie.com',
          playerVars: { rel: 0, modestbranding: 1, enablejsapi: 1 },
          events: {
            onStateChange: (ev) => {
              // 1 = PLAYING, 0 = ENDED
              if (ev.data === 1 && pollTimer === null) {
                lastTimeRef.current = player?.getCurrentTime?.() || 0;
                pollTimer = window.setInterval(() => {
                  const cur = player?.getCurrentTime?.() || 0;
                  const dur = player?.getDuration?.() || 0;
                  const res = accumulateWatchedVideoSeconds({
                    prevWatchedSec: watchedSecRef.current,
                    prevTimeSec: lastTimeRef.current,
                    currentTimeSec: cur,
                    durationSec: dur,
                  });
                  watchedSecRef.current = res.watchedSec;
                  lastTimeRef.current = cur;
                  setWatchedPct(Math.round(res.ratio * 100));
                  if (res.ratio >= completionRatioTarget) {
                    markCompletedOnce();
                  }
                }, 500);
              } else if (ev.data !== 1 && pollTimer !== null) {
                window.clearInterval(pollTimer);
                pollTimer = null;
              }
              if (ev.data === 0) {
                const dur = player?.getDuration?.() || 0;
                if (dur > 0 && watchedSecRef.current / dur >= 0.7) {
                  markCompletedOnce();
                }
              }
            },
            onError: () => {
              if (!cancelled) {
                setYtFallbackIframe(true);
              }
            },
          },
        });
      } catch {
        setYtFallbackIframe(true);
      }
    };

    const win = window as unknown as {
      YT?: YTGlobalLike;
      onYouTubeIframeAPIReady?: () => void;
    };

    if (win.YT?.Player) {
      initPlayer();
    } else {
      const existingScript = document.querySelector('script[src*="youtube.com/iframe_api"]');
      const prevCb = win.onYouTubeIframeAPIReady;
      win.onYouTubeIframeAPIReady = () => {
        prevCb?.();
        initPlayer();
      };
      if (!existingScript) {
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        script.onerror = () => {
          if (!cancelled) setYtFallbackIframe(true);
        };
        document.head.appendChild(script);
      }
      // Fallback si el script externo no responde en 4s (ej. red offline)
      const fallbackTimeout = window.setTimeout(() => {
        if (!cancelled && !player && !win.YT?.Player) {
          setYtFallbackIframe(true);
        }
      }, 4000);

      return () => {
        cancelled = true;
        window.clearTimeout(fallbackTimeout);
        if (pollTimer !== null) window.clearInterval(pollTimer);
        try {
          player?.destroy?.();
        } catch {
          // ignore
        }
      };
    }

    return () => {
      cancelled = true;
      if (pollTimer !== null) window.clearInterval(pollTimer);
      try {
        player?.destroy?.();
      } catch {
        // ignore
      }
    };
  }, [parsed]);

  if (parsed.kind === 'none') {
    return null;
  }

  const thresholdPct = Math.round(VIDEO_COMPLETION_THRESHOLD * 100);
  const displayPct = completed ? 100 : watchedPct;

  return (
    <Paper
      variant="outlined"
      sx={{
        mt: 3,
        p: { xs: 2, md: 2.5 },
        borderRadius: 3.5,
        borderColor: completed
          ? alpha('#10B981', 0.65)
          : isDark
            ? 'rgba(0, 245, 212, 0.4)'
            : 'rgba(13, 148, 136, 0.35)',
        background: isDark
          ? 'linear-gradient(135deg, rgba(4, 24, 34, 0.92) 0%, rgba(15, 23, 42, 0.92) 100%)'
          : 'linear-gradient(135deg, rgba(240, 253, 250, 0.96) 0%, #FFFFFF 100%)',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.75,
      }}
    >
      {/* Encabezado y estado */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <OndemandVideoRoundedIcon color={completed ? 'success' : 'primary'} />
          <Typography variant="subtitle1" fontWeight={900}>
            🎬 Práctica Real en Video (Canal MagIA-Control)
          </Typography>
        </Box>
        <Chip
          size="small"
          color={completed ? 'success' : required ? 'warning' : 'primary'}
          icon={completed ? <CheckCircleRoundedIcon /> : <PlayCircleOutlineRoundedIcon />}
          label={
            completed
              ? '✅ Video completado'
              : `Pendiente de ver (${displayPct}% / ${thresholdPct}%)`
          }
          sx={{ fontWeight: 800 }}
        />
      </Box>

      {/* Barra de progreso de visualización real */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <LinearProgress
          variant="determinate"
          value={displayPct}
          color={completed ? 'success' : 'primary'}
          sx={{
            flex: 1,
            height: 8,
            borderRadius: 4,
            backgroundColor: isDark ? 'rgba(148,163,184,0.2)' : 'rgba(15,23,42,0.1)',
          }}
        />
        <Typography variant="caption" fontWeight={900} sx={{ minWidth: 42, textAlign: 'right' }}>
          {displayPct}%
        </Typography>
      </Box>

      {/* Reproductor HTML5 o YouTube */}
      {parsed.kind === 'local' ? (
        <Box
          sx={{
            borderRadius: 2.5,
            overflow: 'hidden',
            border: '1px solid rgba(0, 245, 212, 0.35)',
            backgroundColor: '#020B12',
          }}
        >
          <video
            key={parsed.src}
            src={parsed.src}
            controls
            playsInline
            preload="metadata"
            style={{ width: '100%', maxHeight: 380, display: 'block', backgroundColor: '#020B12' }}
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              const res = accumulateWatchedVideoSeconds({
                prevWatchedSec: watchedSecRef.current,
                prevTimeSec: lastTimeRef.current,
                currentTimeSec: el.currentTime,
                durationSec: el.duration,
              });
              watchedSecRef.current = res.watchedSec;
              lastTimeRef.current = el.currentTime;
              setWatchedPct(Math.round(res.ratio * 100));
              if (res.ratio >= completionRatioTarget) {
                markCompletedOnce();
              }
            }}
            onSeeked={(e) => {
              // Evitar saltos tramposos: resetea la referencia de tiempo sin sumar el salto
              lastTimeRef.current = e.currentTarget.currentTime;
            }}
            onEnded={(e) => {
              const dur = e.currentTarget.duration || 0;
              if (dur > 0 && watchedSecRef.current / dur >= 0.7) {
                markCompletedOnce();
              }
            }}
            onError={() => {
              setVideoError(
                'No se pudo cargar el video local. Verifica la ruta configurada en el panel de Administración.',
              );
            }}
          />
        </Box>
      ) : (
        <Box
          sx={{
            position: 'relative',
            width: '100%',
            aspectRatio: '16 / 9',
            borderRadius: 2.5,
            overflow: 'hidden',
            border: '1px solid rgba(0, 245, 212, 0.35)',
            backgroundColor: '#020B12',
          }}
        >
          {ytFallbackIframe ? (
            <iframe
              title="Práctica Real en Video MagIA-Control"
              src={parsed.embedUrl}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              style={{ width: '100%', height: '100%', border: 0 }}
            />
          ) : (
            <Box ref={ytContainerRef} sx={{ width: '100%', height: '100%' }} />
          )}
        </Box>
      )}

      {videoError && (
        <Alert severity="warning" sx={{ borderRadius: 2.5 }}>
          {videoError}
        </Alert>
      )}

      {!completed && required && (
        <Typography variant="caption" color="text.secondary" fontWeight={700}>
          Reproduce al menos el <strong>{thresholdPct}%</strong> del video (sin saltos directos al final) para verificar la práctica y habilitar el <strong>Paso 3 · Haciendo y Reto</strong>.
        </Typography>
      )}
    </Paper>
  );
};
