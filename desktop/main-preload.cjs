'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('flockDesktop', {
  isDesktop: true,
  checkForUpdate: () => ipcRenderer.invoke('desktop:check-update'),
  installUpdate: (options) =>
    ipcRenderer.invoke('desktop:install-update', options || {}),
  revealRelease: (appPath) =>
    ipcRenderer.invoke('desktop:reveal-release', appPath),
  chooseReleasesDir: () => ipcRenderer.invoke('desktop:choose-releases-dir'),
  pickLocalFiles: () => ipcRenderer.invoke('desktop:pick-files'),
})
