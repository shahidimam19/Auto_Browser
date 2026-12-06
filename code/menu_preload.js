const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('menuApi', {
  onUpdateState: (callback) => {
    const handler = (event, state) => callback(state);
    ipcRenderer.on('menu:updateState', handler);
    return () => ipcRenderer.removeListener('menu:updateState', handler);
  },
  onThemeChange: (callback) => {
    const handler = (event, theme) => callback(theme);
    ipcRenderer.on('menu:theme', handler);
    return () => ipcRenderer.removeListener('menu:theme', handler);
  },
  invokeAction: (action) => ipcRenderer.send('menu:invokeAction', action),
  close: () => ipcRenderer.send('menu:dismiss'),
  ready: (data) => ipcRenderer.send('menu:ready', data)
});
