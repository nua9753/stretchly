const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('dami', {
  state: () => ipcRenderer.invoke('state'),
  set: (key, value) => ipcRenderer.invoke('set', key, value),
  act: (name) => ipcRenderer.invoke('act', name),
  on: (name, callback) => {
    if (['status', 'settings', 'trees', 'finished', 'section', 'stretchly'].includes(name)) {
      ipcRenderer.on(name, (_event, data) => callback(data))
    }
  }
})
