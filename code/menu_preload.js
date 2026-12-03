const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('menuApi', {
  onUpdateState: (callback) => {
    const handler = (event, state) => callback(state);
    ipcRenderer.on('menu:updateState', handler);
    return () => ipcRenderer.removeListener('menu:updateState', handler);
  },
  invokeAction: (action) => ipcRenderer.send('menu:invokeAction', action),
  close: () => ipcRenderer.send('menu:dismiss'),
  ready: (data) => ipcRenderer.send('menu:ready', data)
});
