// Content script puente entre Control-MagIA Web y el Service Worker MV3
window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  const data = event.data;
  if (!data || data.source !== 'control-magia-web') return;

  if (data.type === 'PING_BRIDGE') {
    chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (response) => {
      window.postMessage(
        {
          source: 'control-magia-lpt-extension',
          type: 'PONG_BRIDGE',
          payload: response || { hostConnected: false },
        },
        '*',
      );
    });
  }

  if (data.type === 'LPT_WRITE') {
    chrome.runtime.sendMessage(
      { type: 'LPT_WRITE', payload: data.payload },
      (response) => {
        window.postMessage(
          {
            source: 'control-magia-lpt-extension',
            type: 'LPT_ACK',
            payload: response || { ok: false, error: 'Sin respuesta del host' },
          },
          '*',
        );
      },
    );
  }
});
