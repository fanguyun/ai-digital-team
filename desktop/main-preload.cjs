'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('flockDesktop', {
  isDesktop: true,
  platform: process.platform,
  supportsWebview: true,
  checkForUpdate: () => ipcRenderer.invoke('desktop:check-update'),
  installUpdate: (options) =>
    ipcRenderer.invoke('desktop:install-update', options || {}),
  revealRelease: (appPath) =>
    ipcRenderer.invoke('desktop:reveal-release', appPath),
  chooseReleasesDir: () => ipcRenderer.invoke('desktop:choose-releases-dir'),
  pickLocalFiles: () => ipcRenderer.invoke('desktop:pick-files'),
  pickDirectory: (options) =>
    ipcRenderer.invoke('desktop:pick-directory', options || {}),
  openExternal: (url) => ipcRenderer.invoke('desktop:open-external', url),
  setBadgeCount: (count) => ipcRenderer.send('desktop:set-badge', count),
})
