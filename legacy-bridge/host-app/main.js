const { app, BrowserWindow } = require('electron');
const path = require('path');
const { WebSocketServer } = require('ws');
const { LptController } = require('./lpt-controller');

const WS_PORT = 9876;
const lpt = new LptController();
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 560,
    height: 440,
    backgroundColor: '#0A1128',
    title: 'Control-MagIA — App Host Puerto Paralelo LPT',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
}

function startWebSocketServer() {
  const wss = new WebSocketServer({ host: '127.0.0.1', port: WS_PORT });
  console.log(`Control-MagIA LPT Host escuchando en ws://127.0.0.1:${WS_PORT}`);

  wss.on('connection', (ws) => {
    ws.send(JSON.stringify({ type: 'READY', port: WS_PORT }));

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'LPT_WRITE') {
          const result = lpt.writeByte(msg.address, msg.value);
          ws.send(JSON.stringify({ type: 'LPT_ACK', ok: true, result }));
          mainWindow?.webContents.send('lpt-update', result);
        }
      } catch (err) {
        ws.send(JSON.stringify({ type: 'ERROR', error: err.message }));
      }
    });
  });
}

app.whenReady().then(() => {
  createWindow();
  startWebSocketServer();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
