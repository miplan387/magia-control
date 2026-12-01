import React, { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Paper,
  Typography,
} from '@mui/material';
import PlayCircleFilledRoundedIcon from '@mui/icons-material/PlayCircleFilledRounded';
import OndemandVideoRoundedIcon from '@mui/icons-material/OndemandVideoRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import PictureAsPdfRoundedIcon from '@mui/icons-material/PictureAsPdfRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ImageRoundedIcon from '@mui/icons-material/ImageRounded';
import LinkRoundedIcon from '@mui/icons-material/LinkRounded';
import type { CourseLesson, LessonResourceItem } from '../lib/api';
import {
  extractYouTubeVideoId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
  isSafeHttpsUrl,
  isSafeWokwiUrl,
} from '../lib/mediaHelpers';

interface LessonMediaResourcesProps {
  lesson: CourseLesson;
}

export const LessonMediaResources: React.FC<LessonMediaResourcesProps> = ({ lesson }) => {
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [wokwiOpen, setWokwiOpen] = useState(false);

  const videoId = extractYouTubeVideoId(lesson.videoUrl);
  const hasWokwi = isSafeWokwiUrl(lesson.wokwiUrl);
  const hasSimulide = isSafeHttpsUrl(lesson.simulideUrl);
  const hasPdf = isSafeHttpsUrl(lesson.guidePdfUrl);

  const extraResources: LessonResourceItem[] = Array.isArray(lesson.labConfig?.resources)
    ? lesson.labConfig!.resources.filter(
        (r) => r && r.title && r.url && (r.url.startsWith('/') || isSafeHttpsUrl(r.url)),
      )
    : [];
  const imageResources = extraResources.filter((r) => r.kind === 'image');
  const otherResources = extraResources.filter((r) => r.kind !== 'image');

  if (!videoId && !hasWokwi && !hasSimulide && !hasPdf && extraResources.length === 0) {
    return null;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 3 }}>
      {/* Reproductor Facade Ligero de YouTube (youtube-nocookie.com) */}
      {videoId && (
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 3.5,
            border: '1.5px solid rgba(0, 245, 212, 0.45)',
            background: 'rgba(4, 34, 35, 0.72)',
            boxShadow: '0 0 24px rgba(0, 245, 212, 0.12)',
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <OndemandVideoRoundedIcon sx={{ color: '#00F5D4' }} />
              <Chip
                size="small"
                label="Micro-Clase Animada"
                sx={{
                  fontWeight: 900,
                  background: 'linear-gradient(90deg, rgba(0,245,212,0.22), rgba(255,0,229,0.22))',
                  border: '1px solid rgba(0,245,212,0.5)',
                  color: '#00F5D4',
                }}
              />
              {lesson.videoDuration && (
                <Chip size="small" variant="outlined" label={lesson.videoDuration} sx={{ fontWeight: 700 }} />
              )}
            </Box>
            {videoPlaying && (
              <Button
                size="small"
                color="inherit"
                startIcon={<CloseRoundedIcon />}
                onClick={() => setVideoPlaying(false)}
              >
                Minimizar video
              </Button>
            )}
          </Box>

          <Box
            sx={{
              position: 'relative',
              width: '100%',
              paddingTop: '56.25%',
              borderRadius: 2.5,
              overflow: 'hidden',
              border: '1px solid rgba(0, 245, 212, 0.5)',
              backgroundColor: '#021215',
            }}
          >
            {!videoPlaying ? (
              <Box
                onClick={() => setVideoPlaying(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setVideoPlaying(true);
                  }
                }}
                sx={{
                  position: 'absolute',
                  inset: 0,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundImage: `linear-gradient(180deg, rgba(2,18,21,0.35) 0%, rgba(2,18,21,0.78) 100%), url(${getYouTubeThumbnailUrl(videoId)})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  transition: 'transform 0.25s ease',
                  '&:hover .play-btn-neon': {
                    transform: 'scale(1.08)',
                    boxShadow: '0 0 28px rgba(0, 245, 212, 0.8)',
                  },
                }}
              >
                <Box
                  className="play-btn-neon"
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    px: 3,
                    py: 1.25,
                    borderRadius: 99,
                    background: 'linear-gradient(90deg, #00F5D4 0%, #00D4FF 100%)',
                    color: '#02181B',
                    fontWeight: 900,
                    boxShadow: '0 0 20px rgba(0, 245, 212, 0.55)',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <PlayCircleFilledRoundedIcon sx={{ fontSize: 30 }} />
                  <Typography variant="subtitle1" fontWeight={900}>
                    Reproducir Micro-Clase
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ mt: 1.25, color: 'rgba(240,253,251,0.85)', fontWeight: 700 }}>
                  Carga diferida sin cookies (youtube-nocookie.com)
                </Typography>
              </Box>
            ) : (
              <iframe
                src={getYouTubeEmbedUrl(videoId)}
                title={`Micro-Clase: ${lesson.title}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  border: 0,
                }}
              />
            )}
          </Box>
        </Paper>
      )}

      {/* Accesos rápidos a Wokwi (bajo demanda), SimulIDE (.sim1) y Guía PDF */}
      {(hasWokwi || hasSimulide || hasPdf) && (
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 3,
            borderColor: 'rgba(255, 0, 229, 0.35)',
            background: 'rgba(5, 42, 41, 0.55)',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Typography variant="subtitle2" fontWeight={800} color="primary">
            Recursos Prácticos y Simuladores de la Lección
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
            {hasWokwi && (
              <>
                <Button
                  size="small"
                  variant="contained"
                  color="secondary"
                  startIcon={<MemoryRoundedIcon />}
                  onClick={() => setWokwiOpen((o) => !o)}
                >
                  {wokwiOpen ? 'Ocultar Simulador Wokwi' : 'Simular en Wokwi'}
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="secondary"
                  endIcon={<OpenInNewRoundedIcon />}
                  href={lesson.wokwiUrl!}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir Wokwi Externo
                </Button>
              </>
            )}

            {hasSimulide && (
              <Button
                size="small"
                variant="outlined"
                color="primary"
                startIcon={<DownloadRoundedIcon />}
                href={lesson.simulideUrl!}
                target="_blank"
                rel="noopener noreferrer"
              >
                Descargar Circuito SimulIDE (.sim1)
              </Button>
            )}

            {hasPdf && (
              <Button
                size="small"
                variant="outlined"
                color="success"
                startIcon={<PictureAsPdfRoundedIcon />}
                href={lesson.guidePdfUrl!}
                target="_blank"
                rel="noopener noreferrer"
              >
                Descargar Guía PDF
              </Button>
            )}
          </Box>

          {/* Visor embebido Wokwi montado estrictamente bajo demanda */}
          {hasWokwi && wokwiOpen && (
            <Box
              sx={{
                position: 'relative',
                width: '100%',
                height: { xs: 360, md: 480 },
                borderRadius: 2.5,
                overflow: 'hidden',
                border: '1.5px solid rgba(255, 0, 229, 0.45)',
                backgroundColor: '#021215',
                mt: 0.5,
              }}
            >
              <iframe
                src={lesson.wokwiUrl!}
                title={`Simulador Wokwi: ${lesson.title}`}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                style={{ width: '100%', height: '100%', border: 0 }}
              />
            </Box>
          )}
        </Paper>
      )}

      {/* Imágenes didácticas y diagramas vinculados a la lección */}
      {imageResources.length > 0 && (
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 3,
            borderColor: 'rgba(0, 212, 255, 0.35)',
            background: 'rgba(4, 34, 35, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ImageRoundedIcon color="primary" fontSize="small" />
            <Typography variant="subtitle2" fontWeight={800} color="primary">
              Esquemas e Imágenes de Apoyo ({imageResources.length})
            </Typography>
          </Box>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: imageResources.length > 1 ? 'repeat(2, 1fr)' : '1fr',
              },
              gap: 1.5,
            }}
          >
            {imageResources.map((img) => (
              <Box
                key={img.id}
                sx={{
                  borderRadius: 2.5,
                  overflow: 'hidden',
                  border: '1px solid rgba(0, 245, 212, 0.3)',
                  backgroundColor: 'rgba(2, 18, 21, 0.8)',
                }}
              >
                <Box
                  component="img"
                  src={img.url}
                  alt={img.title}
                  loading="lazy"
                  sx={{
                    width: '100%',
                    maxHeight: 280,
                    objectFit: 'contain',
                    display: 'block',
                    backgroundColor: '#021215',
                  }}
                />
                <Box sx={{ p: 1.25 }}>
                  <Typography variant="caption" fontWeight={800} display="block">
                    {img.title}
                  </Typography>
                  {img.caption && (
                    <Typography variant="caption" color="text.secondary">
                      {img.caption}
                    </Typography>
                  )}
                </Box>
              </Box>
            ))}
          </Box>
        </Paper>
      )}

      {/* Recursos complementarios adicionales (videos, simulaciones, enlaces, PDFs extra) */}
      {otherResources.length > 0 && (
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 3,
            borderColor: 'rgba(0, 245, 212, 0.3)',
            background: 'rgba(4, 34, 35, 0.4)',
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <LinkRoundedIcon color="primary" fontSize="small" />
            <Typography variant="subtitle2" fontWeight={800} color="primary">
              Material Complementario ({otherResources.length})
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {otherResources.map((res) => (
              <Button
                key={res.id}
                size="small"
                variant="outlined"
                color={res.kind === 'simulation' ? 'secondary' : res.kind === 'pdf' ? 'success' : 'primary'}
                endIcon={<OpenInNewRoundedIcon />}
                href={res.url}
                target={res.url.startsWith('/') ? undefined : '_blank'}
                rel={res.url.startsWith('/') ? undefined : 'noopener noreferrer'}
              >
                {res.title}
              </Button>
            ))}
          </Box>
        </Paper>
      )}
    </Box>
  );
};
