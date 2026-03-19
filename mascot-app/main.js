const { app, BrowserWindow, ipcMain, screen, Menu } = require('electron');
const path = require('path');

let mainWindow;
let scaleFactor = 1.0;
const BASE_WIDTH = 300;
const BASE_HEIGHT = 400;

function resizeWindow(newScale) {
  scaleFactor = Math.max(0.3, Math.min(2.0, newScale));
  const w = Math.round(BASE_WIDTH * scaleFactor);
  const h = Math.round(BASE_HEIGHT * scaleFactor);
  mainWindow.setSize(w, h);
  mainWindow.webContents.send('scale-changed', scaleFactor);
}

function createWindow() {
  const { width: screenWidth, height: screenHeight } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: BASE_WIDTH,
    height: BASE_HEIGHT,
    x: screenWidth - BASE_WIDTH - 20,
    y: screenHeight - BASE_HEIGHT,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  ipcMain.on('show-context-menu', () => {
    const menu = Menu.buildFromTemplate([
      { label: `サイズ: ${Math.round(scaleFactor * 100)}%`, enabled: false },
      { type: 'separator' },
      { label: '小 (50%)', click: () => resizeWindow(0.5) },
      { label: '中 (75%)', click: () => resizeWindow(0.75) },
      { label: '標準 (100%)', click: () => resizeWindow(1.0) },
      { label: '大 (125%)', click: () => resizeWindow(1.25) },
      { label: '特大 (150%)', click: () => resizeWindow(1.5) },
      { type: 'separator' },
      { label: '終了', click: () => app.quit() },
    ]);
    menu.popup(mainWindow);
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
