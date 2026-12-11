// Schmale Brücke ins Spiel: Vollbild umschalten und Beenden (window.desktop)
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  fullscreen: (on) => ipcRenderer.invoke('fullscreen', on),
  quit: () => ipcRenderer.send('quit'),
});
