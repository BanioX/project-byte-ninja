// Desktop-Hülle (Windows, macOS, Linux; Steam-tauglich: eine normale ausführbare Datei ohne Online-Zwang).
// Lädt die gebaute Web-Version aus dist/ über ein eigenes Protokoll (stabile Herkunft für den Spielstand).
const { app, BrowserWindow, protocol, net, Menu, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const DIST = path.join(__dirname, '..', 'dist');
const statePath = () => path.join(app.getPath('userData'), 'window.json');
const readState = () => { try { return JSON.parse(fs.readFileSync(statePath(), 'utf8')); } catch { return { fullscreen: false, width: 1280, height: 720 }; } };
const writeState = (s) => { try { fs.writeFileSync(statePath(), JSON.stringify(s)); } catch { /* egal */ } };

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

function createWindow() {
  const st = readState();
  const win = new BrowserWindow({
    width: st.width || 1280, height: st.height || 720, minWidth: 640, minHeight: 400,
    fullscreen: !!st.fullscreen, backgroundColor: '#070912', autoHideMenuBar: true, show: false,
    title: 'Byte-Ninja', icon: path.join(__dirname, '..', 'dist', 'icons', 'icon-512.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => win.show());
  win.loadURL('app://game/index.html');
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.key === 'F12' && !app.isPackaged) win.webContents.toggleDevTools();
  });
  const save = () => { const [width, height] = win.getSize(); writeState({ fullscreen: win.isFullScreen(), width, height }); };
  win.on('close', save);
  ipcMain.handle('fullscreen', (_e, on) => { if (typeof on === 'boolean') win.setFullScreen(on); return win.isFullScreen(); });
  ipcMain.on('quit', () => app.quit());
}

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(DIST, decodeURIComponent(pathname)));
    if (!file.startsWith(DIST)) return new Response('nein', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => app.quit());
