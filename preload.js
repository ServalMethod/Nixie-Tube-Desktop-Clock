const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('nixie', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  onSettings: (cb) => ipcRenderer.on('settings:changed', (_, s) => cb(s)),
  patch: (p) => ipcRenderer.send('settings:patch', p),
  reset: () => ipcRenderer.send('settings:reset'),
  dragStart: () => ipcRenderer.send('drag:start'),
  dragEnd: () => ipcRenderer.send('drag:end'),
  wheel: (dy) => ipcRenderer.send('win:wheel', dy),
  menu: () => ipcRenderer.send('ui:menu'),
  openSettings: () => ipcRenderer.send('ui:settings'),
  closeSettings: () => ipcRenderer.send('ui:settings-close'),
  minimize: () => ipcRenderer.send('ui:minimize'),
  quit: () => ipcRenderer.send('ui:quit'),
  snap: (corner) => ipcRenderer.send('ui:snap', corner)
});
