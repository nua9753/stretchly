import { ipcRenderer, contextBridge } from 'electron'
import {
  exposeI18next,
  exposeRuntime,
  exposeSettings,
  exposeStretchly
} from './utils/context-bridge-exposers.js'

exposeI18next()
exposeRuntime()
exposeSettings()
exposeStretchly()
contextBridge.exposeInMainWorld('sections', {
  onShow: (callback) => ipcRenderer.on('show-section', (_event, name) => callback(name))
})
