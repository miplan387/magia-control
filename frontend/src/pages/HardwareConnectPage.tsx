import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import UsbRoundedIcon from '@mui/icons-material/UsbRounded';
import BluetoothRoundedIcon from '@mui/icons-material/BluetoothRounded';
import WifiRoundedIcon from '@mui/icons-material/WifiRounded';
import SettingsInputComponentRoundedIcon from '@mui/icons-material/SettingsInputComponentRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import UploadRoundedIcon from '@mui/icons-material/UploadRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import TerminalRoundedIcon from '@mui/icons-material/TerminalRounded';
import BuildCircleRoundedIcon from '@mui/icons-material/BuildCircleRounded';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { billingApi, projectsApi } from '../lib/api';
import type { Project } from '../lib/api';

const LPT_ADDRESSES = ['0x378', '0x278', '0x3BC'];

export const HardwareConnectPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [tab, setTab] = useState<'usb' | 'ble' | 'wifi' | 'lpt'>('usb');

  // Estado USB Web Serial
  const [baudRate, setBaudRate] = useState(115200);
  const [serialConnected, setSerialConnected] = useState(false);
  const serialPortRef = useRef<any>(null);
  const serialWriterRef = useRef<any>(null);

  // Estado BLE
  const [bleConnected, setBleConnected] = useState(false);
  const [bleDeviceName, setBleDeviceName] = useState('');
  const bleCharRef = useRef<any>(null);

  // Estado Wi-Fi WebSocket
  const [wsUrl, setWsUrl] = useState('ws://192.168.1.50:81');
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  // Estado Modo Esclavo GPIO
  const [gpioStates, setGpioStates] = useState<Record<string, boolean>>({
    D2: false,
    D4: false,
    D12: false,
    D13: false,
  });

  // Estado Puente Legado LPT (Fase 10 integrado)
  const [lptAddress, setLptAddress] = useState('0x378');
  const [lptBits, setLptBits] = useState<boolean[]>([false, false, false, false, false, false, false, false]);
  const [extensionDetected, setExtensionDetected] = useState(false);
  const [hasPremiumLicense, setHasPremiumLicense] = useState(false);

  // Terminal / Monitor Serial
  const [commandInput, setCommandInput] = useState('');
  const [compiling, setCompiling] = useState(false);
  const [runningRepl, setRunningRepl] = useState(false);
  const [logs, setLogs] = useState<string[]>([
    '[MagIA-Control Hardware] Selecciona USB (Web Serial), BLE, Wi-Fi o Puente LPT para comunicarte con tu placa.',
  ]);
  const [snackbar, setSnackbar] = useState('');

  const activeProject = projects.find((p) => p.id === selectedProjectId) || null;

  const appendLog = (msg: string) => {
    setLogs((prev) => [...prev.slice(-80), `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  useEffect(() => {
    projectsApi.list().then((list) => {
      setProjects(list);
      const qId = searchParams.get('projectId');
      if (qId && list.some((p) => p.id === qId)) setSelectedProjectId(qId);
      else if (list.length > 0) setSelectedProjectId(list[0].id);
    });

    billingApi
      .verifyLicense()
      .then((res) => setHasPremiumLicense(res.valid))
      .catch(() => setHasPremiumLicense(false));

    // Detectar Extensión Chrome del Puente LPT
    const handleBridgeMessage = (event: MessageEvent) => {
      if (event.data?.source === 'control-magia-lpt-extension') {
        if (event.data.type === 'PONG_BRIDGE') {
          setExtensionDetected(true);
          appendLog('[Puente LPT] Extensión Chrome + App Host detectada y lista.');
        } else if (event.data.type === 'LPT_ACK') {
          appendLog(`[Puente LPT] Confirmación recibida: ${JSON.stringify(event.data.payload)}`);
        }
      }
    };
    window.addEventListener('message', handleBridgeMessage);
    window.postMessage({ source: 'control-magia-web', type: 'PING_BRIDGE' }, '*');

    return () => {
      window.removeEventListener('message', handleBridgeMessage);
      wsRef.current?.close();
      try {
        serialWriterRef.current?.releaseLock?.();
        serialPortRef.current?.close?.();
      } catch {
        // ignore cleanup errors
      }
    };
  }, [searchParams]);

  // 1. Conectar USB (Web Serial API)
  const handleConnectSerial = async () => {
    const nav = navigator as any;
    if (!nav.serial) {
      setSnackbar('Tu navegador no soporta Web Serial API. Usa Google Chrome o Microsoft Edge.');
      return;
    }
    try {
      const port = await nav.serial.requestPort();
      await port.open({ baudRate });
      serialPortRef.current = port;
      setSerialConnected(true);
      appendLog(`[USB Serial] Conectado a ${baudRate} baudios.`);

      const textEncoder = new TextEncoderStream();
      textEncoder.readable.pipeTo(port.writable);
      serialWriterRef.current = textEncoder.writable.getWriter();

      // Lectura asíncrona del monitor serial
      const textDecoder = new TextDecoderStream();
      port.readable.pipeTo(textDecoder.writable);
      const reader = textDecoder.readable.getReader();
      (async () => {
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) appendLog(`[RX USB] ${value.trim()}`);
          }
        } catch {
          // Puerto cerrado
        }
      })();
    } catch (err: unknown) {
      appendLog(`[USB Error] ${err instanceof Error ? err.message : 'Conexión cancelada'}`);
    }
  };

  const handleDisconnectSerial = async () => {
    try {
      serialWriterRef.current?.releaseLock();
      await serialPortRef.current?.close();
    } catch {
      // ignore
    }
    serialPortRef.current = null;
    setSerialConnected(false);
    appendLog('[USB Serial] Desconectado.');
  };

  // 2. Conectar Bluetooth BLE (Web Bluetooth API)
  const handleConnectBle = async () => {
    const nav = navigator as any;
    if (!nav.bluetooth) {
      setSnackbar('Web Bluetooth requiere Chrome/Edge sobre HTTPS o localhost.');
      return;
    }
    try {
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['6e400001-b5a3-f393-e0a9-e50e24dcca9e'], // Nordic UART Service
      });
      setBleDeviceName(device.name || 'Dispositivo ESP32 BLE');
      const server = await device.gatt.connect();
      setBleConnected(true);
      appendLog(`[BLE] Conectado a ${device.name || device.id}`);
      try {
        const service = await server.getPrimaryService('6e400001-b5a3-f393-e0a9-e50e24dcca9e');
        bleCharRef.current = await service.getCharacteristic('6e400002-b5a3-f393-e0a9-e50e24dcca9e');
        appendLog('[BLE] Servicio UART listo para envío de comandos.');
      } catch {
        appendLog('[BLE] Conectado (sin característica Nordic UART estándar; modo monitoreo).');
      }
    } catch (err: unknown) {
      appendLog(`[BLE Error] ${err instanceof Error ? err.message : 'Cancelado'}`);
    }
  };

  // 3. Conectar Wi-Fi (WebSockets)
  const handleToggleWifi = () => {
    if (wsConnected && wsRef.current) {
      wsRef.current.close();
      setWsConnected(false);
      return;
    }
    try {
      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;
      socket.onopen = () => {
        setWsConnected(true);
        appendLog(`[Wi-Fi WS] Conectado a ${wsUrl}`);
      };
      socket.onmessage = (ev) => appendLog(`[RX Wi-Fi] ${String(ev.data)}`);
      socket.onerror = () => appendLog(`[Wi-Fi WS] No se pudo conectar a ${wsUrl}. Verifica la IP del ESP32.`);
      socket.onclose = () => {
        setWsConnected(false);
        appendLog('[Wi-Fi WS] Conexión cerrada.');
      };
    } catch (err: unknown) {
      appendLog(`[Wi-Fi Error] ${err instanceof Error ? err.message : 'URL inválida'}`);
    }
  };

  // Enviar comando por el canal activo
  const sendCommand = async (payload: string) => {
    const clean = payload.trim();
    if (!clean) return;
    appendLog(`[TX] ${clean}`);

    if (tab === 'usb' && serialWriterRef.current) {
      await serialWriterRef.current.write(`${clean}\n`);
    } else if (tab === 'ble' && bleCharRef.current) {
      await bleCharRef.current.writeValue(new TextEncoder().encode(`${clean}\n`));
    } else if (tab === 'wifi' && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(clean);
    }
  };

  const handleToggleGpio = async (pin: string) => {
    const next = !gpioStates[pin];
    setGpioStates((prev) => ({ ...prev, [pin]: next }));
    await sendCommand(JSON.stringify({ cmd: 'GPIO_WRITE', pin, value: next ? 1 : 0 }));
  };

  const handleFlashDownload = () => {
    const code = activeProject?.codeData || '// Genera primero el código en el Editor de Bloques';
    const isPy = code.includes('from machine import') || code.includes('while True:');
    const ext = activeProject?.boardType === 'STM32' ? 'uf2.txt' : isPy ? 'py' : 'ino';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeProject?.name || 'firmware_magia').replace(/\s+/g, '_')}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    appendLog(`[Firmware] Paquete exportado para ${activeProject?.boardType || 'ESP32'} (.${ext}).`);
    setSnackbar('Firmware listo. Si estás conectado por USB puedes cargarlo o usar bootloader UF2.');
  };

  // Ejecución directa de MicroPython por REPL Web Serial (0% costo de servidor)
  const handleRunMicroPythonRepl = async () => {
    const code = activeProject?.codeData?.trim();
    if (!code) {
      setSnackbar('Tu proyecto no tiene código guardado todavía. Genera MicroPython en el Editor de Bloques.');
      return;
    }
    if (!serialConnected || !serialWriterRef.current) {
      setSnackbar('Conecta primero tu ESP32/RP2040 por USB (Web Serial) para ejecutar MicroPython en vivo.');
      return;
    }

    setRunningRepl(true);
    try {
      appendLog('[MicroPython REPL] Interrumpiendo script previo (Ctrl-C) y entrando en Paste Mode (Ctrl-E)...');
      await serialWriterRef.current.write('\x03\x03');
      await new Promise((r) => setTimeout(r, 120));
      await serialWriterRef.current.write('\x05');
      await new Promise((r) => setTimeout(r, 120));

      const lines = code.split(/\r?\n/);
      for (const line of lines) {
        await serialWriterRef.current.write(`${line}\r\n`);
      }
      await new Promise((r) => setTimeout(r, 100));
      await serialWriterRef.current.write('\x04'); // Ctrl-D ejecuta el bloque
      appendLog(`[MicroPython REPL] ${lines.length} líneas ejecutadas directamente en la placa sin compilar en servidor.`);
      setSnackbar('Código MicroPython enviado al REPL de tu placa.');
    } catch (err: unknown) {
      appendLog(`[REPL Error] ${err instanceof Error ? err.message : 'Error al escribir en puerto USB'}`);
    } finally {
      setRunningRepl(false);
    }
  };

  // Compilación aislada / Verificación de firmware en backend
  const handleCompileFirmware = async () => {
    const code = activeProject?.codeData?.trim();
    if (!code) {
      setSnackbar('Guarda primero tu código en el Editor de Bloques antes de compilar.');
      return;
    }
    setCompiling(true);
    appendLog(`[Compilador] Verificando firmware para ${activeProject?.boardType || 'ESP32'}...`);
    try {
      const result = await projectsApi.compile({
        code,
        boardType: activeProject?.boardType || 'ESP32',
        projectName: activeProject?.name,
      });

      result.logs.forEach((line) => appendLog(`[Build] ${line}`));
      result.warnings.forEach((w) => appendLog(`[WARN] ${w}`));
      result.errors.forEach((e) => appendLog(`[ERROR] ${e}`));

      if (result.success && result.binaryBase64 && result.binaryFilename) {
        const bytes = Uint8Array.from(atob(result.binaryBase64), (c) => c.charCodeAt(0));
        const blob = new Blob([bytes], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = result.binaryFilename;
        a.click();
        URL.revokeObjectURL(url);
        setSnackbar(`¡Binario compilado (${result.binaryFilename}) descargado listo para flashear!`);
      } else if (result.success) {
        setSnackbar(
          result.mode === 'micropython-repl'
            ? 'MicroPython validado. Usa "Ejecutar MicroPython REPL" para cargarlo al instante.'
            : `Código verificado (${result.fqbn}). Revisa el Monitor Serial.`,
        );
      } else {
        setSnackbar(`Errores detectados (${result.errors.length}). Revisa el Monitor Serial.`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al compilar';
      appendLog(`[Compilador Error] ${msg}`);
      setSnackbar(msg);
    } finally {
      setCompiling(false);
    }
  };

  const handleToggleLptBit = (bitIndex: number) => {
    if (!hasPremiumLicense) {
      setSnackbar('El Puente de Hardware Legado (LPT) requiere Plan Ingeniero Pro.');
      return;
    }
    const nextBits = [...lptBits];
    nextBits[bitIndex] = !nextBits[bitIndex];
    setLptBits(nextBits);
    const byteValue = nextBits.reduce((acc, bit, idx) => (bit ? acc | (1 << idx) : acc), 0);
    const hexByte = `0x${byteValue.toString(16).toUpperCase().padStart(2, '0')}`;

    window.postMessage(
      {
        source: 'control-magia-web',
        type: 'LPT_WRITE',
        payload: { address: lptAddress, value: byteValue, hex: hexByte },
      },
      '*',
    );
    appendLog(`[Puente LPT ${lptAddress}] Enviado byte ${hexByte} (bin: ${byteValue.toString(2).padStart(8, '0')})`);
  };

  const lptByteValue = lptBits.reduce((acc, bit, idx) => (bit ? acc | (1 << idx) : acc), 0);

  return (
    <DashboardLayout title="Conectar Hardware Real">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {/* Selector de proyecto + botón flashear */}
        <Paper
          sx={{
            p: 2,
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 2,
          }}
        >
          <FormControl size="small" sx={{ minWidth: 240 }}>
            <InputLabel>Proyecto / Firmware</InputLabel>
            <Select
              value={selectedProjectId}
              label="Proyecto / Firmware"
              onChange={(e) => setSelectedProjectId(e.target.value)}
            >
              {projects.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.name} ({p.boardType})
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button
              variant="outlined"
              color="secondary"
              startIcon={compiling ? <CircularProgress size={16} color="inherit" /> : <BuildCircleRoundedIcon />}
              disabled={compiling}
              onClick={handleCompileFirmware}
            >
              {compiling ? 'Verificando...' : 'Compilar / Verificar'}
            </Button>
            <Button
              variant="contained"
              color="success"
              startIcon={runningRepl ? <CircularProgress size={16} color="inherit" /> : <TerminalRoundedIcon />}
              disabled={runningRepl}
              onClick={handleRunMicroPythonRepl}
            >
              Ejecutar MicroPython REPL
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<UploadRoundedIcon />}
              onClick={handleFlashDownload}
            >
              Exportar Firmware ({activeProject?.boardType || 'ESP32'})
            </Button>
          </Box>
        </Paper>

        {/* Pestañas de Protocolos */}
        <Paper sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
            <Tab value="usb" icon={<UsbRoundedIcon />} iconPosition="start" label="USB (Web Serial)" />
            <Tab value="ble" icon={<BluetoothRoundedIcon />} iconPosition="start" label="Bluetooth BLE (ESP32)" />
            <Tab value="wifi" icon={<WifiRoundedIcon />} iconPosition="start" label="Wi-Fi (WebSockets)" />
            <Tab
              value="lpt"
              icon={<SettingsInputComponentRoundedIcon />}
              iconPosition="start"
              label="Puente Legado LPT (Premium)"
            />
          </Tabs>
        </Paper>

        <Grid container spacing={2.5}>
          {/* Panel de Conexión y Control */}
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 3, borderRadius: 3.5, border: '1px solid', borderColor: 'divider', display: 'flex', flexDirection: 'column', gap: 2 }}>
              {tab === 'usb' && (
                <>
                  <Typography variant="h6" fontWeight={800}>
                    Conexión USB — Web Serial API
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Compatible con ESP32, Arduino UNO/Mega y STM32 (con bootloader UF2 o conversor USB-TTL).
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
                    <FormControl size="small" sx={{ minWidth: 140 }}>
                      <InputLabel>Baudios</InputLabel>
                      <Select value={baudRate} label="Baudios" onChange={(e) => setBaudRate(Number(e.target.value))}>
                        <MenuItem value={9600}>9600</MenuItem>
                        <MenuItem value={57600}>57600</MenuItem>
                        <MenuItem value={115200}>115200</MenuItem>
                      </Select>
                    </FormControl>
                    <Button
                      variant="contained"
                      color={serialConnected ? 'error' : 'primary'}
                      startIcon={<UsbRoundedIcon />}
                      onClick={serialConnected ? handleDisconnectSerial : handleConnectSerial}
                    >
                      {serialConnected ? 'Desconectar USB' : 'Buscar y Conectar Puerto USB'}
                    </Button>
                  </Box>
                </>
              )}

              {tab === 'ble' && (
                <>
                  <Typography variant="h6" fontWeight={800}>
                    Conexión Bluetooth Low Energy (ESP32 BLE)
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Escanea dispositivos ESP32 cercanos con servicio Nordic UART BLE desde tu navegador.
                  </Typography>
                  <Button variant="contained" color="primary" startIcon={<BluetoothRoundedIcon />} onClick={handleConnectBle}>
                    {bleConnected ? `Conectado: ${bleDeviceName}` : 'Escanear Dispositivos BLE'}
                  </Button>
                </>
              )}

              {tab === 'wifi' && (
                <>
                  <Typography variant="h6" fontWeight={800}>
                    Conexión Wi-Fi — WebSockets en Tiempo Real
                  </Typography>
                  <TextField
                    size="small"
                    label="Dirección WebSocket del ESP32"
                    value={wsUrl}
                    onChange={(e) => setWsUrl(e.target.value)}
                    fullWidth
                  />
                  <Button
                    variant="contained"
                    color={wsConnected ? 'error' : 'primary'}
                    startIcon={<WifiRoundedIcon />}
                    onClick={handleToggleWifi}
                  >
                    {wsConnected ? 'Desconectar WebSocket' : 'Conectar por Wi-Fi'}
                  </Button>
                </>
              )}

              {tab === 'lpt' && (
                <>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                    <Typography variant="h6" fontWeight={800}>
                      Puente Hardware Legado — Puerto Paralelo (LPT)
                    </Typography>
                    <Chip
                      label={extensionDetected ? 'Extensión Chrome Detectada' : 'Extensión No Detectada'}
                      color={extensionDetected ? 'success' : 'warning'}
                      size="small"
                    />
                  </Box>

                  {!hasPremiumLicense && (
                    <Alert
                      severity="warning"
                      icon={<LockRoundedIcon />}
                      action={
                        <Button size="small" color="inherit" onClick={() => navigate('/pricing')}>
                          Ver Pro
                        </Button>
                      }
                    >
                      El control de puerto paralelo LPT (Extensión Chrome + App Host Electron) forma parte del plan <strong>Ingeniero / Maker Pro</strong>.
                    </Alert>
                  )}

                  <FormControl size="small" sx={{ maxWidth: 200 }}>
                    <InputLabel>Dirección Base LPT</InputLabel>
                    <Select value={lptAddress} label="Dirección Base LPT" onChange={(e) => setLptAddress(e.target.value)}>
                      {LPT_ADDRESSES.map((addr) => (
                        <MenuItem key={addr} value={addr}>
                          LPT ({addr})
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <Typography variant="subtitle2" fontWeight={700}>
                    Pines de Datos D0–D7 · Valor: 0x{lptByteValue.toString(16).toUpperCase().padStart(2, '0')} ({lptByteValue.toString(2).padStart(8, '0')})
                  </Typography>

                  <Grid container spacing={1}>
                    {lptBits.map((bit, idx) => (
                      <Grid item xs={3} key={idx}>
                        <Paper
                          variant="outlined"
                          sx={{
                            p: 1,
                            textAlign: 'center',
                            borderColor: bit ? '#00D4FF' : 'divider',
                            cursor: 'pointer',
                          }}
                          onClick={() => handleToggleLptBit(idx)}
                        >
                          <Typography variant="caption" fontWeight={800} display="block">
                            D{idx}
                          </Typography>
                          <Chip label={bit ? '1' : '0'} size="small" color={bit ? 'primary' : 'default'} />
                        </Paper>
                      </Grid>
                    ))}
                  </Grid>
                </>
              )}

              {/* Control Bidireccional Modo Esclavo (USB / BLE / Wi-Fi) */}
              {tab !== 'lpt' && (
                <Box sx={{ mt: 1, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="subtitle2" fontWeight={800} gutterBottom>
                    Control Bidireccional en Vivo (Modo Esclavo GPIO)
                  </Typography>
                  <Grid container spacing={1.5}>
                    {Object.entries(gpioStates).map(([pin, state]) => (
                      <Grid item xs={6} key={pin}>
                        <Paper
                          variant="outlined"
                          sx={{
                            px: 1.5,
                            py: 0.75,
                            borderRadius: 2,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <Typography variant="body2" fontWeight={700}>
                            {pin}
                          </Typography>
                          <Switch checked={state} onChange={() => handleToggleGpio(pin)} color="primary" />
                        </Paper>
                      </Grid>
                    ))}
                  </Grid>
                </Box>
              )}
            </Paper>
          </Grid>

          {/* Terminal / Monitor Serial */}
          <Grid item xs={12} md={6}>
            <Paper
              sx={{
                p: 2.5,
                borderRadius: 3.5,
                backgroundColor: '#070D20',
                color: '#E2E8F0',
                border: '1px solid rgba(0, 212, 255, 0.28)',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 1.5,
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="subtitle1" fontWeight={800} color="#00D4FF">
                  Monitor / Terminal Serial
                </Typography>
                <Button size="small" onClick={() => setLogs([])} sx={{ color: '#94A3B8' }}>
                  Limpiar
                </Button>
              </Box>

              <Box
                sx={{
                  flexGrow: 1,
                  minHeight: 280,
                  maxHeight: 360,
                  overflowY: 'auto',
                  p: 1.5,
                  borderRadius: 2,
                  backgroundColor: '#040814',
                  fontFamily: 'monospace',
                  fontSize: '0.8rem',
                  lineHeight: 1.6,
                  color: '#38BDF8',
                }}
              >
                {logs.map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </Box>

              <Box
                component="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendCommand(commandInput);
                  setCommandInput('');
                }}
                sx={{ display: 'flex', gap: 1 }}
              >
                <TextField
                  size="small"
                  fullWidth
                  placeholder="Enviar comando serial (ej. LED:1 o STATUS)..."
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  sx={{
                    input: { color: '#FFFFFF' },
                    fieldset: { borderColor: 'rgba(0,212,255,0.3)' },
                  }}
                />
                <Button type="submit" variant="contained" color="primary" endIcon={<SendRoundedIcon />}>
                  Enviar
                </Button>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Box>

      <Snackbar
        open={Boolean(snackbar)}
        autoHideDuration={3500}
        onClose={() => setSnackbar('')}
        message={snackbar}
      />
    </DashboardLayout>
  );
};
