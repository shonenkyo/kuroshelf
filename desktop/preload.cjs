'use strict';

const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('kuroShelfDesktop', {
  isDesktopApp: true,
  platform: process.platform,
});
