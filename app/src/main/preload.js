// The only things the pages may ask the app to do.
const { contextBridge, ipcRenderer } = require('electron');
const on = (ch) => (fn) => ipcRenderer.on(ch, (_, v) => fn(v));
contextBridge.exposeInMainWorld('bridge', {
  load: () => ipcRenderer.invoke('load'), save: (d) => ipcRenderer.invoke('save', d),
  interactive: (v) => ipcRenderer.send('interactive', v), ready: () => ipcRenderer.send('ready'), home: () => ipcRenderer.send('home'), quit: () => ipcRenderer.send('quit'),
  onCursor: on('cursor'), onLedges: on('ledges'), onPause: on('pause'), onSettings: on('settings'), onCommand: on('command'),
});
