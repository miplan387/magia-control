const HOST_WS_URL = 'ws://127.0.0.1:9876';
const DEFAULT_API_URL = 'http://localhost:3000';

let socket = null;
let hostConnected = false;

function connectHost() {
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return;
  }
  try {
    socket = new WebSocket(HOST_WS_URL);
    socket.onopen = () => {
      hostConnected = true;
    };
    socket.onclose = () => {
      hostConnected = false;
      setTimeout(connectHost, 4000);
    };
    socket.onerror = () => {
      hostConnected = false;
    };
  } catch {
    hostConnected = false;
  }
}

connectHost();

async function verifyLicense() {
  const { apiToken, apiUrl } = await chrome.storage.local.get(['apiToken', 'apiUrl']);
  if (!apiToken) return { valid: false, reason: 'Token de licencia no configurado' };

  try {
    const res = await fetch(`${apiUrl || DEFAULT_API_URL}/billing/license/verify`, {
      headers: { Authorization: `Bearer ${apiToken}` },
    });
    if (!res.ok) return { valid: false, reason: 'Licencia inválida o expirada' };
    return await res.json();
  } catch {
    return { valid: false, reason: 'No se pudo contactar al servidor de licencias' };
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'GET_STATUS') {
    verifyLicense().then((license) => {
      sendResponse({ hostConnected, license });
    });
    return true;
  }

  if (message.type === 'LPT_WRITE') {
    verifyLicense().then((license) => {
      if (!license.valid) {
        sendResponse({ ok: false, error: 'Se requiere licencia Premium Control-MagIA activa.' });
        return;
      }
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        connectHost();
        sendResponse({ ok: false, error: 'App Host Electron (puerto 9876) no conectada.' });
        return;
      }
      socket.send(JSON.stringify({ type: 'LPT_WRITE', ...message.payload }));
      sendResponse({ ok: true, sent: message.payload });
    });
    return true;
  }
  return false;
});
