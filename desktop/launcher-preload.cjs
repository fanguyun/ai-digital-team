'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('flockLauncher', {
  hide: () => ipcRenderer.send('launcher:hide'),
  openMain: (target) => ipcRenderer.send('launcher:open-main', target || {}),
  readClipboardText: () => ipcRenderer.invoke('launcher:read-clipboard'),
  getTrayState: () => ipcRenderer.invoke('tray:get-state'),
  resizeTray: (height) => ipcRenderer.send('tray:resize', height),
  runTrayAction: (action, payload) =>
    ipcRenderer.send('tray:action', { action, payload }),
  onTrayState: (listener) => {
    if (typeof listener !== 'function') return () => {}
    const handler = (_event, state) => listener(state)
    ipcRenderer.on('tray:state', handler)
    return () => ipcRenderer.off('tray:state', handler)
  },
  onShown: (listener) => {
    if (typeof listener !== 'function') return () => {}
    const handler = () => listener()
    ipcRenderer.on('launcher:shown', handler)
    return () => ipcRenderer.off('launcher:shown', handler)
  },
})
