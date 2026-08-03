import {
  app, BrowserWindow, Menu, ipcMain, shell,
} from 'electron';
import fs from 'fs';
import path from 'path';
import os from 'os';

// needed in case process is undefined under Linux
const platform = process.platform || os.platform();

let mainWindow;

function windowIconPath() {
  const nextToMain = path.resolve(__dirname, 'icons/icon.png');
  if (fs.existsSync(nextToMain)) {
    return nextToMain;
  }
  // Quasar dev serves main from .quasar/electron/ without copying icons there
  return path.resolve(process.cwd(), 'src/assets/logo/favicon.png');
}

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function buildApplicationMenu() {
  const isMac = process.platform === 'darwin';

  const navigateSubmenu = [
    {
      label: 'Workflows',
      click: () => sendToRenderer('ruzivo:navigate', 'workflows'),
    },
    {
      label: 'Documents',
      click: () => sendToRenderer('ruzivo:navigate', 'documents'),
    },
    {
      label: 'Documentation',
      click: () => sendToRenderer('ruzivo:navigate', 'documentation'),
    },
    {
      label: 'Profile',
      click: () => sendToRenderer('ruzivo:navigate', 'profile'),
    },
  ];

  /** @type {import('electron').MenuItemConstructorOptions[]} */
  const template = [
    ...(isMac
      ? [{
        label: app.name,
        submenu: [
          { role: 'about' },
          { type: 'separator' },
          { role: 'services' },
          { type: 'separator' },
          { role: 'hide' },
          { role: 'hideOthers' },
          { role: 'unhide' },
          { type: 'separator' },
          { role: 'quit' },
        ],
      }]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Log out',
          click: () => sendToRenderer('ruzivo:menu', { action: 'logout' }),
        },
        { type: 'separator' },
        {
          label: 'Reload app',
          accelerator: 'F5',
          click: () => sendToRenderer('ruzivo:menu', { action: 'reload' }),
        },
        ...(!isMac
          ? [
            { type: 'separator' },
            { role: 'quit' },
          ]
          : []),
      ],
    },
    {
      label: 'Navigate',
      submenu: navigateSubmenu,
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        ...(isMac
          ? [
            { role: 'pasteAndMatchStyle' },
            { role: 'delete' },
            { role: 'selectAll' },
          ]
          : [
            { role: 'delete' },
            { type: 'separator' },
            { role: 'selectAll' },
          ]),
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'close' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  /**
   * Initial window options
   */
  mainWindow = new BrowserWindow({
    icon: windowIconPath(),
    title: 'Ruzivoflow',

    // Sizes are window sizes (no useContentSize), so they line up with the
    // minimums below. The old 1000x600 content size sat under Quasar's `md`
    // breakpoint (1024px), so a fresh install opened straight into the node
    // editor's "Desktop only" gate — new users read that as the app being
    // broken. Launch maximized instead, and never let the window shrink below
    // the breakpoint.
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 720,

    // Show only once the renderer has painted, otherwise the window appears at
    // its restored size and visibly jumps when maximize() lands.
    show: false,

    webPreferences: {
      contextIsolation: true,
      // More info: https://v2.quasar.dev/quasar-cli-vite/developing-electron-apps/electron-preload-script
      preload: path.resolve(__dirname, process.env.QUASAR_ELECTRON_PRELOAD),
    },
  });

  mainWindow.maximize();

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  mainWindow.loadURL(process.env.APP_URL);

  if (process.env.DEBUGGING) {
    // if on DEV or Production with debug enabled
    mainWindow.webContents.openDevTools();
  } else {
    // we're on production; no access to devtools pls
    mainWindow.webContents.on('devtools-opened', () => {
      mainWindow.webContents.closeDevTools();
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  buildApplicationMenu();
}

// Paystack checkout opens in the OS default browser, not this app's own
// BrowserWindow (no remote payment page/CSP relaxation inside the shell).
// The webhook — not this redirect — is the authoritative activation path,
// so there's no need to bounce back into the app afterwards.
ipcMain.handle('ruzivo:open-external', (_event, url) => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
  } catch {
    return false;
  }
  shell.openExternal(url);
  return true;
});

ipcMain.handle('ruzivo:maximize-window', () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return false;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.maximize();
  return true;
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});
