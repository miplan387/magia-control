const apiUrlInput = document.getElementById('apiUrl');
const apiTokenInput = document.getElementById('apiToken');
const statusBox = document.getElementById('status');

function refreshStatus() {
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res) => {
    if (!res) {
      statusBox.textContent = 'Sin conexión con el Service Worker.';
      return;
    }
    const hostText = res.hostConnected ? 'App Host: CONECTADA (:9876)' : 'App Host: DESCONECTADA';
    const licText = res.license?.valid
      ? `Licencia: ACTIVA (${res.license.plan})`
      : `Licencia: NO VALIDADA (${res.license?.reason || 'Plan Free'})`;
    statusBox.innerHTML = `${hostText}<br/>${licText}`;
  });
}

chrome.storage.local.get(['apiUrl', 'apiToken'], (data) => {
  apiUrlInput.value = data.apiUrl || 'http://localhost:3000';
  apiTokenInput.value = data.apiToken || '';
  refreshStatus();
});

document.getElementById('saveBtn').addEventListener('click', () => {
  chrome.storage.local.set(
    {
      apiUrl: apiUrlInput.value.trim() || 'http://localhost:3000',
      apiToken: apiTokenInput.value.trim(),
    },
    refreshStatus,
  );
});
