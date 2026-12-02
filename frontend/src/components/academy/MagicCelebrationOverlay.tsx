import React, { useEffect, useRef } from 'react';
import { Box, Chip, Typography } from '@mui/material';
import {
  MAGIC_CELEBRATION_PRESETS,
  buildCelebrationHeadline,
  type MagicCelebrationKind,
  type MagicCelebrationTier,
} from '../../lib/academy/evaluationEngine';

export interface MagicCelebrationEvent {
  id: number;
  kind: MagicCelebrationKind;
  tier?: MagicCelebrationTier;
  streak?: number;
  badgeTitle?: string;
}

export interface MagicCelebrationOverlayProps {
  event: MagicCelebrationEvent | null;
  onDone: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  gravity: number;
  shape: 'confetti' | 'star' | 'spark';
  rotation: number;
  vRot: number;
}

const NEON_COLORS = ['#00F5D4', '#FF00E5', '#FACC15', '#00FF87', '#38BDF8', '#A855F7', '#F97316'];

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const outerA = (i * 2 * Math.PI) / 5 - Math.PI / 2;
    const innerA = outerA + Math.PI / 5;
    if (i === 0) ctx.moveTo(Math.cos(outerA) * r, Math.sin(outerA) * r);
    else ctx.lineTo(Math.cos(outerA) * r, Math.sin(outerA) * r);
    ctx.lineTo(Math.cos(innerA) * (r * 0.45), Math.sin(innerA) * (r * 0.45));
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const AnimatedMerlinCelebrationSvg: React.FC<{ isGrand: boolean }> = ({ isGrand }) => (
  <Box
    sx={{
      position: 'relative',
      width: isGrand ? 96 : 78,
      height: isGrand ? 96 : 78,
      '@keyframes merlinBounceJoy': {
        '0%': { transform: 'scale(0.5) rotate(-8deg)' },
        '45%': { transform: 'scale(1.12) rotate(5deg)' },
        '70%': { transform: 'scale(0.96) rotate(-3deg)' },
        '100%': { transform: 'scale(1) rotate(0deg)' },
      },
      animation: 'merlinBounceJoy 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards',
    }}
  >
    <svg width="100%" height="100%" viewBox="0 0 96 96" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="merlinCelAura" cx="48" cy="48" r="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isGrand ? '#FACC15' : '#00F5D4'} stopOpacity="0.52" />
          <stop offset="65%" stopColor="#7C3AED" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#07141F" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="merlinCelHat" x1="22" y1="8" x2="66" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#00F5D4" />
        </linearGradient>
      </defs>
      {/* Halo mágico brillante */}
      <circle cx="48" cy="48" r="44" fill="url(#merlinCelAura)" />
      <circle
        cx="48"
        cy="48"
        r="38"
        stroke={isGrand ? '#FACC15' : '#00F5D4'}
        strokeWidth="2"
        strokeDasharray="6 4"
        opacity="0.85"
      />
      {/* Sombrero de Mago Merlín */}
      <path d="M46 10L24 41H68L46 10Z" fill="url(#merlinCelHat)" stroke="#E2E8F0" strokeWidth="1.6" strokeLinejoin="round" />
      <ellipse cx="46" cy="41" rx="26" ry="6.5" fill="#1E1B4B" stroke="#00F5D4" strokeWidth="1.6" />
      <path d="M46 19L48 24L53 24.5L49 28L50.2 33L46 30.3L41.8 33L43 28L39 24.5L44 24L46 19Z" fill="#FACC15" />
      {/* Rostro feliz y ojos brillantes */}
      <circle cx="46" cy="54" r="14" fill="#FDE68A" />
      <path d="M39 52C40.5 49.5 42.5 49.5 44 52" stroke="#0F172A" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M48 52C49.5 49.5 51.5 49.5 53 52" stroke="#0F172A" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M41 58C43.5 61.5 48.5 61.5 51 58" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
      {/* Barba blanca clásica */}
      <path d="M32 58C32 71 38 79 46 82C54 79 60 71 60 58C54 62 38 62 32 58Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
      {/* Varita mágica lanzando chispas */}
      <line x1="65" y1="68" x2="82" y2="44" stroke="#A16207" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M83 36L85 41L90 42L86 45L87 50L83 47L79 50L80 45L76 42L81 41L83 36Z" fill="#FACC15" />
      <circle cx="77" cy="32" r="2.2" fill="#00F5D4" />
      <circle cx="89" cy="34" r="1.8" fill="#FF00E5" />
    </svg>
  </Box>
);

export const MagicCelebrationOverlay: React.FC<MagicCelebrationOverlayProps> = ({
  event,
  onDone,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const preset = event ? MAGIC_CELEBRATION_PRESETS[event.kind] : null;
  const effectiveTier: MagicCelebrationTier = event?.tier || preset?.tier || 'micro';
  const durationMs =
    effectiveTier === 'grand'
      ? Math.max(3500, preset?.durationMs || 3500)
      : Math.max(3000, preset?.durationMs || 3000);

  // Temporizador de auto-cierre limpio
  useEffect(() => {
    if (!event) return;
    const timer = window.setTimeout(() => {
      onDone();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [event, durationMs, onDone]);

  // Motor ligero de confeti, estrellas y fuegos artificiales en HTML5 <canvas>
  useEffect(() => {
    if (!event || typeof window === 'undefined') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth || 1024;
    const height = window.innerHeight || 768;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particles: Particle[] = [];
    const spawnBurst = (cx: number, cy: number, count: number, speedScale: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const speed = (2.2 + Math.random() * 5.2) * speedScale;
        const roll = Math.random();
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (1.2 + Math.random() * 2.2),
          size: roll < 0.35 ? 6 + Math.random() * 5 : 4 + Math.random() * 4,
          color: NEON_COLORS[i % NEON_COLORS.length],
          alpha: 1,
          decay: 0.008 + Math.random() * 0.008,
          gravity: 0.11 + Math.random() * 0.05,
          shape: roll < 0.45 ? 'confetti' : roll < 0.75 ? 'star' : 'spark',
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.22,
        });
      }
    };

    // Estallido inicial central
    spawnBurst(width * 0.5, height * 0.44, effectiveTier === 'grand' ? 68 : 40, effectiveTier === 'grand' ? 1.25 : 0.95);

    // En Gran Premiación: fuegos artificiales escalonados en varios puntos del cielo
    const burstTimers: number[] = [];
    if (effectiveTier === 'grand') {
      const fireworks = [
        { delay: 380, x: width * 0.28, y: height * 0.32, count: 44 },
        { delay: 780, x: width * 0.72, y: height * 0.3, count: 44 },
        { delay: 1250, x: width * 0.36, y: height * 0.52, count: 40 },
        { delay: 1650, x: width * 0.65, y: height * 0.46, count: 46 },
      ];
      for (const fw of fireworks) {
        burstTimers.push(
          window.setTimeout(() => {
            spawnBurst(fw.x, fw.y, fw.count, 1.15);
          }, fw.delay),
        );
      }
    }

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.99;
        p.rotation += p.vRot;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02 || p.y > height + 40) {
          particles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
        ctx.fillStyle = p.color;
        if (p.shape === 'confetti') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
          ctx.restore();
        } else if (p.shape === 'star') {
          drawStar(ctx, p.x, p.y, p.size * 0.75, p.rotation);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      if (particles.length > 0 || burstTimers.length > 0) {
        rafId = window.requestAnimationFrame(render);
      }
    };
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      for (const t of burstTimers) window.clearTimeout(t);
      ctx.clearRect(0, 0, width, height);
    };
  }, [event, effectiveTier]);

  if (!event || !preset) return null;

  const isGrand = effectiveTier === 'grand';
  const headline = buildCelebrationHeadline(event.kind, event.streak);

  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: 1500,
        pointerEvents: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
      }}
    >
      {/* Lienzo de partículas: confeti, estrellas doradas y fuegos artificiales */}
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          pointerEvents: 'none',
        }}
      />

      {/* Tarjeta central flotante con Mago Merlín animado */}
      <Box
        key={event.id}
        sx={{
          position: 'relative',
          zIndex: 1,
          px: isGrand ? 4.5 : 3.5,
          py: isGrand ? 3 : 2.5,
          borderRadius: 4,
          background: isGrand
            ? 'linear-gradient(135deg, rgba(6, 36, 44, 0.96) 0%, rgba(44, 14, 78, 0.96) 100%)'
            : 'linear-gradient(135deg, rgba(5, 28, 36, 0.95) 0%, rgba(28, 12, 54, 0.95) 100%)',
          border: `2px solid ${preset.accentColor}`,
          boxShadow: `0 0 42px ${preset.accentColor}77, 0 20px 46px rgba(0, 0, 0, 0.6)`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 1,
          maxWidth: isGrand ? 440 : 390,
          '@keyframes magiaPopInOut': {
            '0%': { opacity: 0, transform: 'scale(0.72) translateY(18px)' },
            '12%': { opacity: 1, transform: 'scale(1.05) translateY(0px)' },
            '20%': { opacity: 1, transform: 'scale(1) translateY(0px)' },
            '86%': { opacity: 1, transform: 'scale(1) translateY(0px)' },
            '100%': { opacity: 0, transform: 'scale(0.92) translateY(-10px)' },
          },
          animation: `magiaPopInOut ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) forwards`,
        }}
      >
        <AnimatedMerlinCelebrationSvg isGrand={isGrand} />

        <Typography
          variant={isGrand ? 'h6' : 'subtitle1'}
          fontWeight={900}
          sx={{ color: '#F8FAFC', lineHeight: 1.2 }}
        >
          {headline}
        </Typography>

        <Typography variant="caption" sx={{ color: preset.accentColor, fontWeight: 700 }}>
          {preset.subtitle}
        </Typography>

        {event.badgeTitle && (
          <Chip
            size="small"
            label={`🏅 Insignia: ${event.badgeTitle}`}
            sx={{
              mt: 0.5,
              fontWeight: 900,
              backgroundColor: 'rgba(250, 204, 21, 0.2)',
              color: '#FDE047',
              border: '1px solid rgba(250, 204, 21, 0.55)',
            }}
          />
        )}
      </Box>
    </Box>
  );
};
