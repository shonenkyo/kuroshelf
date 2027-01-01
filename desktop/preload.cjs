'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kuroShelfDesktop', {
  isDesktopApp: true,
  platform: process.platform,
  getUpdateState: () => ipcRenderer.invoke('kuroshelf:get-update-state'),
  checkForUpdates: () => ipcRenderer.invoke('kuroshelf:check-for-updates'),
  installUpdate: () => ipcRenderer.invoke('kuroshelf:install-update'),
  onUpdateStatus: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('kuroshelf:update-status', listener);
    return () => ipcRenderer.removeListener('kuroshelf:update-status', listener);
  },
});
