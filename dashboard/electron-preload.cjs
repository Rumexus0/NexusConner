const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nexusRpc', {
  isElectron: true,
  setActivity: (config) => ipcRenderer.invoke('nexus-rpc:set', config),
  clear: () => ipcRenderer.invoke('nexus-rpc:clear'),
  status: () => ipcRenderer.invoke('nexus-rpc:status'),
});
