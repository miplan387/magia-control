import React from 'react';
import type { ElectronicComponentDef, PlacedComponent } from '../../lib/electronicComponentsCatalog';

interface HighResArtworkProps {
  comp: PlacedComponent;
  def: ElectronicComponentDef;
  selected: boolean;
  running: boolean;
  builtinLedOn: boolean;
  ledBrightness: number;
  currentMa?: number;
  lightMode: boolean;
}

/**
 * Renderizado SVG vectorial de alta resolución para placas MCU (ESP32, ESP8266, Arduino, STM32),
 * LEDs 5 mm con óptica realista y alerta de sobrecorriente, y Conectores / Borneras.
 * Devuelve `null` si el componente usa el renderizador estándar.
 */
export function renderHighResComponentArtwork({
  comp,
  def,
  selected,
  running,
  builtinLedOn,
  ledBrightness,
  currentMa = 0,
  lightMode,
}: HighResArtworkProps): React.ReactNode | null {
  const w = def.width;
  const h = def.height;
  const cx = w / 2;
  const cy = h / 2;
  const selStroke = lightMode ? '#0284C7' : '#00F5D4';
  const logicV = Number(comp.params.voltageV ?? def.defaultParams.voltageV ?? 3.3);

  // ===========================================================================
  // 1. ESP32 DEVKIT V1 / ESP32-S3 (Alta resolución: antena meandro, blindaje RF, USB, EN/BOOT)
  // ===========================================================================
  if (def.id === 'mcu_esp32_devkit' || def.id === 'mcu_esp32_s3') {
    const isS3 = def.id === 'mcu_esp32_s3';
    return (
      <>
        {/* PCB principal oscuro mate */}
        <rect
          width={w}
          height={h}
          rx="8"
          fill="#0C1722"
          stroke={selected ? selStroke : '#1E3A5F'}
          strokeWidth={selected ? 2.8 : 1.8}
        />
        {/* Filas de pines dorados laterales */}
        <rect x="3" y="14" width="7" height={h - 28} rx="2" fill="#111827" stroke="#334155" strokeWidth="0.7" />
        <rect x={w - 10} y="14" width="7" height={h - 28} rx="2" fill="#111827" stroke="#334155" strokeWidth="0.7" />
        {Array.from({ length: 7 }).map((_, i) => {
          const py = 20 + i * ((h - 40) / 6);
          return (
            <g key={i}>
              <circle cx="6.5" cy={py} r="1.8" fill="#EAB308" stroke="#713F12" strokeWidth="0.4" />
              <circle cx={w - 6.5} cy={py} r="1.8" fill="#EAB308" stroke="#713F12" strokeWidth="0.4" />
            </g>
          );
        })}

        {/* Antena PCB meandro dorada (zona superior) */}
        <rect x={cx - 32} y="6" width="64" height="16" rx="2" fill="#091119" stroke="#334155" strokeWidth="0.6" />
        <path
          d={`M ${cx - 24} 19 L ${cx - 24} 10 L ${cx - 16} 10 L ${cx - 16} 17 L ${cx - 8} 17 L ${cx - 8} 10 L ${cx} 10 L ${cx} 17 L ${cx + 8} 17 L ${cx + 8} 10 L ${cx + 16} 10 L ${cx + 16} 17 L ${cx + 24} 17 L ${cx + 24} 10`}
          fill="none"
          stroke="#F59E0B"
          strokeWidth="1.6"
          strokeLinecap="square"
        />

        {/* Blindaje metálico RF ESP-WROOM-32 / ESP32-S3 */}
        <rect
          x={cx - 34}
          y="23"
          width="68"
          height="54"
          rx="3"
          fill="#94A3B8"
          stroke="#E2E8F0"
          strokeWidth="1.1"
        />
        <rect x={cx - 31} y="26" width="62" height="48" rx="2" fill="#CBD5E1" fillOpacity="0.28" />
        <text x={cx} y="43" textAnchor="middle" fill="#0F172A" fontSize="7.8" fontWeight="900" fontFamily="monospace">
          {isS3 ? 'ESP32-S3' : 'ESP-WROOM'}
        </text>
        <text x={cx} y="54" textAnchor="middle" fill="#1E293B" fontSize="7" fontWeight="800" fontFamily="monospace">
          {isS3 ? 'WROOM-1' : '32 · WiFi/BT'}
        </text>
        <text x={cx} y="66" textAnchor="middle" fill="#334155" fontSize="6.4" fontWeight="700" fontFamily="monospace">
          {comp.label} · {logicV}V
        </text>

        {/* Regulador AMS1117 + CP2102 */}
        <rect x={cx - 26} y="84" width="16" height="12" rx="1.5" fill="#1F2937" stroke="#64748B" strokeWidth="0.7" />
        <rect x={cx + 8} y="84" width="18" height="14" rx="1.5" fill="#111827" stroke="#64748B" strokeWidth="0.7" />

        {/* Botones táctiles EN y BOOT */}
        <rect x={cx - 32} y={h - 32} width="14" height="12" rx="2" fill="#CBD5E1" stroke="#475569" strokeWidth="0.8" />
        <circle cx={cx - 25} cy={h - 26} r="3.2" fill="#1E293B" />
        <text x={cx - 25} y={h - 35} textAnchor="middle" fill="#94A3B8" fontSize="5.8" fontWeight="800">EN</text>

        <rect x={cx + 18} y={h - 32} width="14" height="12" rx="2" fill="#CBD5E1" stroke="#475569" strokeWidth="0.8" />
        <circle cx={cx + 25} cy={h - 26} r="3.2" fill="#1E293B" />
        <text x={cx + 25} y={h - 35} textAnchor="middle" fill="#94A3B8" fontSize="5.8" fontWeight="800">BOOT</text>

        {/* LED PWR (Rojo) y LED Integrado D2 (Azul/Cian animado) */}
        <rect
          x={cx - 12}
          y={h - 26}
          width="5"
          height="3.5"
          rx="1"
          fill={running ? '#EF4444' : '#450A0A'}
          style={{ filter: running ? 'drop-shadow(0 0 4px #EF4444)' : 'none' }}
        />
        <rect
          x={cx + 7}
          y={h - 26}
          width="5"
          height="3.5"
          rx="1"
          fill={running && builtinLedOn ? '#38BDF8' : '#0C4A6E'}
          style={{ filter: running && builtinLedOn ? 'drop-shadow(0 0 6px #38BDF8)' : 'none' }}
        />

        {/* Conector metálico USB-C / Micro-USB */}
        <rect x={cx - 14} y={h - 14} width="28" height="13" rx="2.5" fill="#94A3B8" stroke="#E2E8F0" strokeWidth="1" />
        <rect x={cx - 9} y={h - 10} width="18" height="6" rx="1.5" fill="#1E293B" />
      </>
    );
  }

  // ===========================================================================
  // 2. ESP8266 NodeMCU Amica (PCB azul marino, antena zig-zag, ESP-12E, RST/FLASH)
  // ===========================================================================
  if (def.id === 'mcu_esp8266_nodemcu') {
    return (
      <>
        <rect
          width={w}
          height={h}
          rx="7"
          fill="#0B1F3A"
          stroke={selected ? selStroke : '#38BDF8'}
          strokeWidth={selected ? 2.8 : 1.7}
        />
        {/* Agujeros de montaje en 4 esquinas */}
        {[
          [8, 8],
          [w - 8, 8],
          [8, h - 8],
          [w - 8, h - 8],
        ].map(([mx, my], idx) => (
          <circle key={idx} cx={mx} cy={my} r="3" fill="#050C12" stroke="#EAB308" strokeWidth="1.2" />
        ))}

        {/* Antena PCB WiFi dorada */}
        <path
          d={`M ${cx - 22} 18 L ${cx - 22} 9 L ${cx - 12} 9 L ${cx - 12} 16 L ${cx - 2} 16 L ${cx - 2} 9 L ${cx + 10} 9 L ${cx + 10} 16 L ${cx + 22} 16 L ${cx + 22} 9`}
          fill="none"
          stroke="#FBBF24"
          strokeWidth="1.7"
        />

        {/* Blindaje ESP-12E */}
        <rect x={cx - 32} y="22" width="64" height="50" rx="3" fill="#CBD5E1" stroke="#F8FAFC" strokeWidth="1" />
        <text x={cx} y="42" textAnchor="middle" fill="#0F172A" fontSize="8" fontWeight="900" fontFamily="monospace">
          ESP-12E
        </text>
        <text x={cx} y="53" textAnchor="middle" fill="#1E293B" fontSize="6.8" fontWeight="800" fontFamily="monospace">
          NodeMCU · {logicV}V
        </text>
        <text x={cx} y="64" textAnchor="middle" fill="#334155" fontSize="6.4" fontWeight="700" fontFamily="monospace">
          {comp.label} (Wi-Fi)
        </text>

        {/* Chip CP2102 + AMS1117 */}
        <rect x={cx - 10} y="80" width="20" height="20" rx="2" fill="#111827" stroke="#64748B" strokeWidth="0.8" />

        {/* Botones RST y FLASH */}
        <rect x={cx - 30} y={h - 30} width="13" height="11" rx="2" fill="#E2E8F0" stroke="#475569" strokeWidth="0.8" />
        <circle cx={cx - 23.5} cy={h - 24.5} r="2.8" fill="#1E293B" />
        <text x={cx - 23.5} y={h - 33} textAnchor="middle" fill="#93C5FD" fontSize="5.5" fontWeight="800">RST</text>

        <rect x={cx + 17} y={h - 30} width="13" height="11" rx="2" fill="#E2E8F0" stroke="#475569" strokeWidth="0.8" />
        <circle cx={cx + 23.5} cy={h - 24.5} r="2.8" fill="#1E293B" />
        <text x={cx + 23.5} y={h - 33} textAnchor="middle" fill="#93C5FD" fontSize="5.5" fontWeight="800">FLASH</text>

        {/* LED Azul D4 */}
        <circle
          cx={cx + 22}
          cy="28"
          r="3.2"
          fill={running && builtinLedOn ? '#38BDF8' : '#1E293B'}
          style={{ filter: running && builtinLedOn ? 'drop-shadow(0 0 6px #38BDF8)' : 'none' }}
        />

        {/* Micro-USB */}
        <rect x={cx - 13} y={h - 13} width="26" height="12" rx="2" fill="#94A3B8" stroke="#E2E8F0" strokeWidth="0.9" />
      </>
    );
  }

  // ===========================================================================
  // 3. ARDUINO UNO R3 & STM32 BLUEPILL (Alta resolución)
  // ===========================================================================
  if (def.id === 'mcu_arduino_uno') {
    return (
      <>
        <rect
          width={w}
          height={h}
          rx="8"
          fill="#006D77"
          stroke={selected ? selStroke : '#22D3EE'}
          strokeWidth={selected ? 2.8 : 1.8}
        />
        {/* Puerto USB-B metálico + Jack DC */}
        <rect x={cx - 38} y="4" width="24" height="20" rx="2" fill="#CBD5E1" stroke="#64748B" strokeWidth="1" />
        <rect x={cx + 16} y="4" width="20" height="22" rx="2" fill="#111827" stroke="#475569" strokeWidth="1" />
        {/* Chip ATmega328P DIP-28 */}
        <rect x={cx - 24} y={cy - 18} width="48" height="46" rx="2.5" fill="#111827" stroke="#475569" strokeWidth="1" />
        <text x={cx} y={cy - 1} textAnchor="middle" fill="#E2E8F0" fontSize="7.4" fontWeight="900" fontFamily="monospace">
          ATmega328P
        </text>
        <text x={cx} y={cy + 11} textAnchor="middle" fill="#67E8F9" fontSize="7" fontWeight="800" fontFamily="monospace">
          UNO · {logicV}V
        </text>
        <text x={cx} y={cy + 22} textAnchor="middle" fill="#94A3B8" fontSize="6.4" fontFamily="monospace">
          {comp.label}
        </text>
        {/* LED ON (Verde) y LED D13 (Ámbar) */}
        <circle cx={cx - 16} cy={h - 14} r="3.6" fill={running ? '#22C55E' : '#14532D'} />
        <circle
          cx={cx + 16}
          cy={h - 14}
          r="4"
          fill={running && builtinLedOn ? '#FACC15' : '#422006'}
          style={{ filter: running && builtinLedOn ? 'drop-shadow(0 0 6px #FACC15)' : 'none' }}
        />
      </>
    );
  }

  if (def.id === 'mcu_stm32_bluepill') {
    return (
      <>
        <rect
          width={w}
          height={h}
          rx="7"
          fill="#1E3A8A"
          stroke={selected ? selStroke : '#60A5FA'}
          strokeWidth={selected ? 2.8 : 1.7}
        />
        {/* Chip ARM LQFP-48 rotado 45° */}
        <g transform={`translate(${cx}, ${cy - 4}) rotate(45)`}>
          <rect x="-18" y="-18" width="36" height="36" rx="2" fill="#0F172A" stroke="#94A3B8" strokeWidth="1" />
        </g>
        <text x={cx} y={cy - 5} textAnchor="middle" fill="#F8FAFC" fontSize="7.2" fontWeight="900" fontFamily="monospace">
          STM32F103
        </text>
        <text x={cx} y={cy + 6} textAnchor="middle" fill="#93C5FD" fontSize="6.6" fontWeight="800" fontFamily="monospace">
          {comp.label} · {logicV}V
        </text>
        {/* Jumpers amarillos BOOT0/1 */}
        <rect x={cx - 16} y="12" width="12" height="7" rx="1" fill="#FACC15" stroke="#713F12" strokeWidth="0.7" />
        <rect x={cx + 4} y="12" width="12" height="7" rx="1" fill="#FACC15" stroke="#713F12" strokeWidth="0.7" />
        {/* LED PC13 + Micro-USB */}
        <circle
          cx={cx + 18}
          cy={h - 24}
          r="3.5"
          fill={running && builtinLedOn ? '#34D399' : '#064E3B'}
          style={{ filter: running && builtinLedOn ? 'drop-shadow(0 0 6px #34D399)' : 'none' }}
        />
        <rect x={cx - 12} y={h - 13} width="24" height="11" rx="2" fill="#CBD5E1" stroke="#64748B" strokeWidth="0.8" />
      </>
    );
  }

  // ===========================================================================
  // 4. LED 5mm DE ALTA RESOLUCIÓN (Óptica translúcida, bisel Cátodo, halo y alerta sobrecorriente)
  // ===========================================================================
  if (def.symbolType === 'led') {
    const col = String(comp.params.color || def.accentColor);
    const lit = ledBrightness > 0.08;
    const overcurrent = running && currentMa > 25;
    const leadStroke = lightMode ? '#475569' : '#CBD5E1';

    return (
      <>
        <rect
          width={w}
          height={h}
          rx="9"
          fill={lightMode ? '#FFFFFF' : '#07181D'}
          stroke={overcurrent ? '#EF4444' : selected ? selStroke : col}
          strokeWidth={selected || overcurrent ? 2.5 : 1.5}
        />
        {/* Patillas metálicas Ánodo (izquierda) y Cátodo (derecha) */}
        <line x1="2" y1={cy - 3} x2={cx - 14} y2={cy - 3} stroke={leadStroke} strokeWidth="2.4" />
        <line x1={cx + 14} y1={cy - 3} x2={w - 2} y2={cy - 3} stroke={leadStroke} strokeWidth="2.4" />

        {/* Halo externo suave proporcional al brillo */}
        {lit && (
          <circle
            cx={cx}
            cy={cy - 4}
            r={19 + ledBrightness * 6}
            fill={col}
            fillOpacity={0.14 + ledBrightness * 0.28}
            style={{ filter: `blur(2px)` }}
          />
        )}

        {/* Anillo base del LED con muesca plana en el lado Cátodo (K) */}
        <path
          d={`M ${cx + 12} ${cy - 15} A 16 16 0 1 0 ${cx + 12} ${cy + 7} Z`}
          fill={lit ? col : lightMode ? '#E2E8F0' : '#1E293B'}
          fillOpacity={lit ? 0.42 + ledBrightness * 0.56 : 0.95}
          stroke={col}
          strokeWidth="2"
        />

        {/* Yunque interno (Cátodo) y poste (Ánodo) visibles dentro de la cápsula */}
        <path d={`M ${cx - 8} ${cy - 4} L ${cx - 2} ${cy - 4} L ${cx - 2} ${cy - 9} L ${cx - 6} ${cy - 9} Z`} fill="#94A3B8" opacity="0.65" />
        <path d={`M ${cx + 1} ${cy - 9} L ${cx + 8} ${cy - 9} L ${cx + 8} ${cy - 2} L ${cx + 2} ${cy - 2} Z`} fill="#CBD5E1" opacity="0.7" />

        {/* Reflejo especular de domo epóxico */}
        <ellipse cx={cx - 5} cy={cy - 10} rx="4.2" ry="2.4" transform={`rotate(-25 ${cx - 5} ${cy - 10})`} fill="#FFFFFF" fillOpacity={lit ? 0.72 : 0.35} />

        {/* Etiqueta + estado / alerta de sobrecorriente */}
        <text x={cx} y={h - 4} textAnchor="middle" fill={overcurrent ? '#EF4444' : lightMode ? '#0F172A' : '#E2E8F0'} fontSize="8" fontWeight="900">
          {overcurrent ? `⚠️ ${comp.label} ${currentMa.toFixed(0)}mA` : `${comp.label}${lit ? ' ● ON' : ''}`}
        </text>
      </>
    );
  }

  // ===========================================================================
  // 5. CONECTORES Y BORNERAS (5.08 mm con tornillos metálicos y Headers 2.54 mm dorados)
  // ===========================================================================
  if (def.symbolType === 'connector') {
    const isTerminal = def.id.includes('terminal');
    const pinCount = Math.max(def.pins.length, 2);

    if (isTerminal) {
      return (
        <>
          {/* Bloque verde PCB de bornera 5.08 mm */}
          <rect
            width={w}
            height={h}
            rx="6"
            fill="#15803D"
            stroke={selected ? selStroke : '#4ADE80'}
            strokeWidth={selected ? 2.5 : 1.6}
          />
          <rect x="6" y="6" width={w - 12} height={h - 18} rx="3" fill="#166534" stroke="#22C55E" strokeWidth="0.8" />
          {/* Tornillos metálicos ranurados por canal */}
          {Array.from({ length: pinCount }).map((_, idx) => {
            const sy = 14 + idx * ((h - 32) / Math.max(1, pinCount - 1));
            return (
              <g key={idx}>
                <circle cx={cx} cy={sy} r="6.2" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
                <line x1={cx - 4.2} y1={sy - 2.2} x2={cx + 4.2} y2={sy + 2.2} stroke="#1E293B" strokeWidth="1.6" />
              </g>
            );
          })}
          <text x={cx} y={h - 3} textAnchor="middle" fill="#DCFCE7" fontSize="7.6" fontWeight="900" fontFamily="monospace">
            {comp.label} ({pinCount}P 5.08mm)
          </text>
        </>
      );
    }

    // Pin Header 2.54 mm negro biselado con pines dorados cuadrados
    return (
      <>
        <rect
          width={w}
          height={h}
          rx="5"
          fill="#18181B"
          stroke={selected ? selStroke : '#94A3B8'}
          strokeWidth={selected ? 2.5 : 1.4}
        />
        {Array.from({ length: pinCount }).map((_, idx) => {
          const sy = 12 + idx * ((h - 28) / Math.max(1, pinCount - 1));
          return (
            <g key={idx}>
              <rect x={cx - 8} y={sy - 4.5} width="16" height="9" rx="1.5" fill="#27272A" stroke="#52525B" strokeWidth="0.7" />
              <rect x={cx - 2.5} y={sy - 2.5} width="5" height="5" fill="#FACC15" stroke="#854D0E" strokeWidth="0.6" />
            </g>
          );
        })}
        <text x={cx} y={h - 3} textAnchor="middle" fill="#E2E8F0" fontSize="7.4" fontWeight="800" fontFamily="monospace">
          {comp.label} ({pinCount}P)
        </text>
      </>
    );
  }

  return null;
}
