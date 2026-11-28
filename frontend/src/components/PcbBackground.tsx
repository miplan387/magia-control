import React from 'react';
import { Box } from '@mui/material';
import { useTheme } from '@mui/material/styles';

interface PcbBackgroundProps {
  /** Activa 4 micro-pulsos luminosos discretos viajando por las pistas (ej. en LandingPage) */
  animatedPulses?: boolean;
  /** Altura máxima del patrón antes de desvanecerse hacia abajo */
  height?: number | string;
}

/**
 * Fondo vectorial ligero de pistas de circuito impreso (PCB) con quiebres auténticos a 45°,
 * buses paralelos y vías/pads circulares. 100% SVG + CSS puro (pointer-events: none).
 */
export const PcbBackground: React.FC<PcbBackgroundProps> = ({
  animatedPulses = false,
  height = 760,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const traceMain = isDark ? 'rgba(0, 245, 212, 0.09)' : 'rgba(13, 148, 136, 0.11)';
  const traceAccent = isDark ? 'rgba(255, 0, 229, 0.07)' : 'rgba(192, 38, 211, 0.08)';
  const viaStroke = isDark ? 'rgba(0, 245, 212, 0.16)' : 'rgba(13, 148, 136, 0.19)';
  const viaAccent = isDark ? 'rgba(255, 0, 229, 0.13)' : 'rgba(192, 38, 211, 0.14)';
  const holeFill = isDark ? '#032224' : '#E6FAF6';
  const pulseCyan = isDark ? '#00F5D4' : '#0D9488';
  const pulseMagenta = isDark ? '#FF00E5' : '#C026D3';

  return (
    <Box
      aria-hidden="true"
      sx={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height,
        pointerEvents: 'none',
        zIndex: 0,
        overflow: 'hidden',
        maskImage:
          'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.72) 52%, rgba(0,0,0,0.18) 84%, transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.72) 52%, rgba(0,0,0,0.18) 84%, transparent 100%)',
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1440 760"
        preserveAspectRatio="xMidYMin slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* === BUS PARALELO IZQUIERDO (3 pistas con quiebres auténticos a 45°) === */}
        <g stroke={traceMain} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M -20 96 L 140 96 L 210 166 L 210 310 L 290 390 L 430 390" />
          <path d="M -20 112 L 132 112 L 194 174 L 194 318 L 282 406 L 410 406" />
          <path d="M -20 128 L 124 128 L 178 182 L 178 326 L 274 422 L 365 422" />

          {/* Ramal superior izquierdo */}
          <path d="M 280 -10 L 280 86 L 350 156 L 520 156 L 568 108 L 690 108" />
          <path d="M 296 -10 L 296 78 L 358 140 L 512 140 L 560 92 L 668 92" />

          {/* Pista inferior izquierda */}
          <path d="M 60 560 L 160 560 L 230 490 L 390 490 L 455 555 L 590 555" />
          <path d="M 110 660 L 245 660 L 315 590 L 430 590" />
        </g>

        {/* === BUS PARALELO DERECHO (quiebres a 45° hacia el centro y bordes) === */}
        <g stroke={traceMain} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 1460 110 L 1290 110 L 1215 185 L 1215 335 L 1130 420 L 975 420" />
          <path d="M 1460 126 L 1298 126 L 1231 193 L 1231 343 L 1138 436 L 995 436" />
          <path d="M 1460 142 L 1306 142 L 1247 201 L 1247 351 L 1146 452 L 1035 452" />

          {/* Ramal superior derecho */}
          <path d="M 1120 -10 L 1120 74 L 1045 149 L 870 149 L 818 97 L 735 97" />
          <path d="M 1104 -10 L 1104 66 L 1037 133 L 878 133 L 826 81 L 760 81" />

          {/* Ramal inferior derecho */}
          <path d="M 1390 540 L 1270 540 L 1200 610 L 1030 610 L 965 545 L 860 545" />
        </g>

        {/* === TRAZAS DE ACENTO MAGENTA SUAVE (buses de reloj / datos IA) === */}
        <g stroke={traceAccent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 480 -10 L 480 62 L 534 116 L 635 116 L 685 166 L 785 166" />
          <path d="M 945 220 L 1045 220 L 1105 280 L 1105 365 L 1055 415" />
          <path d="M 330 240 L 420 240 L 470 290 L 470 355" />
          <path d="M 880 640 L 795 640 L 745 590 L 630 590" />
        </g>

        {/* === VÍAS Y PADS CIRCULARES (anillo exterior + perforación) === */}
        <g stroke={viaStroke} strokeWidth="2" fill={holeFill}>
          {[
            [430, 390, 5.5],
            [410, 406, 4.5],
            [365, 422, 4.5],
            [690, 108, 5.5],
            [668, 92, 4.5],
            [590, 555, 5],
            [430, 590, 4.5],
            [60, 560, 5],
            [975, 420, 5.5],
            [995, 436, 4.5],
            [1035, 452, 4.5],
            [735, 97, 5.5],
            [760, 81, 4.5],
            [860, 545, 5],
            [1390, 540, 5],
            [210, 235, 4],
            [1215, 255, 4],
          ].map(([cx, cy, r], idx) => (
            <g key={`via-${idx}`}>
              <circle cx={cx} cy={cy} r={r} />
              <circle cx={cx} cy={cy} r={r * 0.36} fill={viaStroke} stroke="none" />
            </g>
          ))}
        </g>

        {/* Vías magenta sutiles */}
        <g stroke={viaAccent} strokeWidth="2" fill={holeFill}>
          {[
            [785, 166, 5],
            [945, 220, 4.5],
            [1055, 415, 4.5],
            [330, 240, 4.5],
            [470, 355, 4.5],
            [630, 590, 5],
          ].map(([cx, cy, r], idx) => (
            <circle key={`mvia-${idx}`} cx={cx} cy={cy} r={r} />
          ))}
        </g>

        {/* === 4 MICRO-PULSOS LUMINOSOS DISCRETOS EN PORTADA (CSS puro, respeta reduced-motion) === */}
        {animatedPulses && (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path
              className="pcb-pulse pcb-pulse-1"
              d="M -20 96 L 140 96 L 210 166 L 210 310 L 290 390 L 430 390"
              stroke={pulseCyan}
              strokeWidth="2.4"
              pathLength={100}
            />
            <path
              className="pcb-pulse pcb-pulse-2"
              d="M 1460 110 L 1290 110 L 1215 185 L 1215 335 L 1130 420 L 975 420"
              stroke={pulseCyan}
              strokeWidth="2.4"
              pathLength={100}
            />
            <path
              className="pcb-pulse pcb-pulse-3"
              d="M 480 -10 L 480 62 L 534 116 L 635 116 L 685 166 L 785 166"
              stroke={pulseMagenta}
              strokeWidth="2.2"
              pathLength={100}
            />
            <path
              className="pcb-pulse pcb-pulse-4"
              d="M 1390 540 L 1270 540 L 1200 610 L 1030 610 L 965 545 L 860 545"
              stroke={pulseMagenta}
              strokeWidth="2.2"
              pathLength={100}
            />
          </g>
        )}
      </svg>
    </Box>
  );
};
