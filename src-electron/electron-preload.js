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
  // Payment checkout (Paystack) opens in the OS default browser rather than
  // inside the app's own BrowserWindow — see useCheckout.js.
  openExternal(url) {
    return ipcRenderer.invoke('ruzivo:open-external', url);
  },
});
