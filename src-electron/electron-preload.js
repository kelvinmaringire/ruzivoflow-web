import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('ruzivoElectron', {
  onNavigate(callback) {
    const listener = (_event, routeName) => {
      callback(routeName);
    };
    ipcRenderer.on('ruzivo:navigate', listener);
    return () => {
      ipcRenderer.removeListener('ruzivo:navigate', listener);
    };
  },
  onMenuAction(callback) {
    const listener = (_event, payload) => {
      callback(payload);
    };
    ipcRenderer.on('ruzivo:menu', listener);
    return () => {
      ipcRenderer.removeListener('ruzivo:menu', listener);
    };
  },
});
