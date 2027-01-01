'use strict';

const { app, BrowserWindow, Menu, dialog, ipcMain, session, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  autoUpdater = null;
}

const PREFERRED_PORT = 4173;
const UPDATE_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000; // Every 4 hours
let mainWindow = null;
let serverProcess = null;
let serverUrl = '';
let updateTimer = null;
let updaterInitialized = false;

const pkgMeta = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
  } catch {
    return {};
  }
})();

const githubRepoSlug = (() => {
  const pub = Array.isArray(pkgMeta?.build?.publish) ? pkgMeta.build.publish[0] : pkgMeta?.build?.publish;
  if (pub && pub.provider === 'github' && pub.owner && pub.repo) {
    return `${pub.owner}/${pub.repo}`;
  }
  if (typeof pkgMeta?.kuroShelfRepo === 'string' && /^[^/\s]+\/[^/\s]+$/.test(pkgMeta.kuroShelfRepo)) {
    return pkgMeta.kuroShelfRepo;
  }
  return '';
})();

let updateState = {
  status: 'idle',
  currentVersion: app.getVersion(),
  latestVersion: null,
  percent: 0,
  message: '',
  releaseNotesUrl: githubRepoSlug ? `https://github.com/${githubRepoSlug}/releases/latest` : '',
};

function broadcastUpdateState(patch) {
  updateState = { ...updateState, ...patch, currentVersion: app.getVersion() };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('kuroshelf:update-status', updateState);
  }
}

function setupAutoUpdater() {
  if (updaterInitialized) return;
  updaterInitialized = true;

  if (!app.isPackaged || !autoUpdater || !githubRepoSlug) {
    updateState.status = 'unavailable';
    updateState.message = !app.isPackaged
      ? 'Auto-updates run in the installed Windows release build.'
      : 'Release repository is not configured in this build.';
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on('checking-for-update', () => {
    broadcastUpdateState({
      status: 'checking',
      message: 'Checking GitHub Releases for updates…',
    });
  });

  autoUpdater.on('update-available', (info) => {
    broadcastUpdateState({
      status: 'available',
      latestVersion: info?.version || null,
      percent: 0,
      message: info?.version ? `Downloading KuroShelf v${info.version}…` : 'Downloading update…',
      releaseNotesUrl: info?.version
        ? `https://github.com/${githubRepoSlug}/releases/tag/v${info.version}`
        : `https://github.com/${githubRepoSlug}/releases/latest`,
    });
  });

  autoUpdater.on('update-not-available', (info) => {
    broadcastUpdateState({
      status: 'up-to-date',
      latestVersion: info?.version || app.getVersion(),
      percent: 100,
      message: 'You are on the latest release.',
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    const pct = Math.max(0, Math.min(100, Math.round(progress?.percent ?? 0)));
    broadcastUpdateState({
      status: 'downloading',
      percent: pct,
      message: updateState.latestVersion
        ? `Downloading v${updateState.latestVersion} (${pct}%)…`
        : `Downloading update (${pct}%)…`,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    broadcastUpdateState({
      status: 'downloaded',
      latestVersion: info?.version || updateState.latestVersion,
      percent: 100,
      message: info?.version
        ? `KuroShelf v${info.version} is ready to install.`
        : 'Update downloaded and ready to install.',
    });
  });

  autoUpdater.on('error', (err) => {
    const msg = err instanceof Error ? err.message : 'Could not check for updates.';
    broadcastUpdateState({
      status: 'error',
      message: msg.slice(0, 180),
    });
  });
}

async function triggerUpdateCheck() {
  setupAutoUpdater();
  if (!app.isPackaged || !autoUpdater || !githubRepoSlug) {
    return updateState;
  }
  try {
    await autoUpdater.checkForUpdates();
  } catch (err) {
    broadcastUpdateState({
      status: 'error',
      message: err instanceof Error ? err.message.slice(0, 180) : 'Update check failed.',
    });
  }
  return updateState;
}

const hasLock = app.requestSingleInstanceLock();
if (!hasLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function isPortAvailable(port, host = 'localhost') {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', () => resolve(false));
    tester.once('listening', () => {
      tester.close(() => resolve(true));
    });
    tester.listen(port, host);
  });
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, 'localhost', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : PREFERRED_PORT;
      srv.close(() => resolve(port));
    });
  });
}

async function choosePort() {
  if (await isPortAvailable(PREFERRED_PORT, 'localhost')) {
    return PREFERRED_PORT;
  }
  return getFreePort();
}

function waitForHealth(url, timeoutMs = 18000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const probe = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode >= 200 && res.statusCode < 500) {
          resolve();
        } else {
          retry();
        }
      });
      req.on('error', retry);
      req.setTimeout(1500, () => {
        req.destroy();
        retry();
      });
    };

    const retry = () => {
      if (Date.now() - startedAt > timeoutMs) {
        reject(new Error('KuroShelf local server did not start in time.'));
        return;
      }
      setTimeout(probe, 250);
    };

    probe();
  });
}

function resolveDistDir() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'app-dist');
  }
  const bundledDesktopDist = path.join(__dirname, 'app-dist');
  const rootDist = path.join(__dirname, '..', 'dist');
  if (fs.existsSync(path.join(bundledDesktopDist, 'server.mjs'))) {
    return bundledDesktopDist;
  }
  return rootDist;
}

async function startLocalServer() {
  const port = await choosePort();
  const distDir = resolveDistDir();
  const serverEntry = path.join(distDir, 'server.mjs');

  serverProcess = spawn(process.execPath, [serverEntry], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      NODE_ENV: 'production',
      HOST: 'localhost',
      PORT: String(port),
      DIST_DIR: distDir,
      ...(githubRepoSlug ? { GITHUB_REPO: githubRepoSlug } : {}),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  serverProcess.stdout?.on('data', (chunk) => {
    process.stdout.write(`[server] ${chunk}`);
  });
  serverProcess.stderr?.on('data', (chunk) => {
    process.stderr.write(`[server] ${chunk}`);
  });

  const healthUrl = `http://localhost:${port}/api/health`;
  await waitForHealth(healthUrl);
  serverUrl = `http://localhost:${port}`;
  return serverUrl;
}

function stopLocalServer() {
  if (updateTimer) {
    clearInterval(updateTimer);
    updateTimer = null;
  }
  if (serverProcess && !serverProcess.killed) {
    try {
      serverProcess.kill('SIGTERM');
    } catch {
      // Ignore shutdown race
    }
    serverProcess = null;
  }
}

function isAuthPopupUrl(rawUrl) {
  if (!rawUrl || rawUrl === 'about:blank' || rawUrl === 'about:blank#blocked') {
    return true;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (serverUrl && parsed.origin === new URL(serverUrl).origin) return true;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'accounts.google.com' ||
      host === 'apis.google.com' ||
      host.endsWith('.firebaseapp.com') ||
      host.endsWith('.web.app') ||
      host.endsWith('.google.com') ||
      host.endsWith('.googleusercontent.com') ||
      host.endsWith('.googleapis.com') ||
      host.endsWith('.gstatic.com')
    );
  } catch {
    return false;
  }
}

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function buildMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'quit', label: 'Exit KuroShelf' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'close' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Check for Updates…',
          click: () => {
            void triggerUpdateCheck();
          },
        },
        ...(githubRepoSlug
          ? [
              {
                label: 'GitHub Releases',
                click: () => {
                  void shell.openExternal(`https://github.com/${githubRepoSlug}/releases`);
                },
              },
            ]
          : []),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow(url) {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    title: 'KuroShelf',
    backgroundColor: '#0e1116',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.webContents.once('did-finish-load', () => {
    mainWindow?.webContents.send('kuroshelf:update-status', updateState);
    if (app.isPackaged && autoUpdater && githubRepoSlug) {
      setTimeout(() => {
        void triggerUpdateCheck();
      }, 3000);
      if (updateTimer) clearInterval(updateTimer);
      updateTimer = setInterval(() => {
        void triggerUpdateCheck();
      }, UPDATE_CHECK_INTERVAL_MS);
    }
  });

  const cleanUserAgent = (app.userAgentFallback || '')
    .replace(/\s*Electron\/[^\s]+/i, '')
    .replace(/\s*KuroShelf\/[^\s]+/i, '')
    .trim();
  if (cleanUserAgent) {
    mainWindow.webContents.setUserAgent(cleanUserAgent);
  }

  mainWindow.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    if (isAuthPopupUrl(targetUrl)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          title: 'Sign in — KuroShelf',
          autoHideMenuBar: true,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (isSafeExternalUrl(targetUrl)) {
      void shell.openExternal(targetUrl);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-create-window', (childWindow) => {
    if (cleanUserAgent) {
      childWindow.webContents.setUserAgent(cleanUserAgent);
    }
    childWindow.webContents.setWindowOpenHandler(({ url: nestedUrl }) => {
      if (isAuthPopupUrl(nestedUrl)) return { action: 'allow' };
      if (isSafeExternalUrl(nestedUrl)) void shell.openExternal(nestedUrl);
      return { action: 'deny' };
    });
    childWindow.webContents.on('will-navigate', (event, nestedUrl) => {
      if (isAuthPopupUrl(nestedUrl)) return;
      if (isSafeExternalUrl(nestedUrl)) {
        event.preventDefault();
        void shell.openExternal(nestedUrl);
      }
    });
  });

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (serverUrl && targetUrl.startsWith(serverUrl)) return;
    if (isAuthPopupUrl(targetUrl)) return;
    if (isSafeExternalUrl(targetUrl)) {
      event.preventDefault();
      void shell.openExternal(targetUrl);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  void mainWindow.loadURL(url);
}

ipcMain.handle('kuroshelf:get-update-state', () => updateState);
ipcMain.handle('kuroshelf:check-for-updates', () => triggerUpdateCheck());
ipcMain.handle('kuroshelf:install-update', () => {
  if (!autoUpdater || updateState.status !== 'downloaded') {
    return false;
  }
  stopLocalServer();
  setImmediate(() => {
    autoUpdater.quitAndInstall(false, true);
  });
  return true;
});

app.whenReady().then(async () => {
  const cleanUa = (app.userAgentFallback || '')
    .replace(/\s*Electron\/[^\s]+/i, '')
    .replace(/\s*KuroShelf\/[^\s]+/i, '')
    .trim();
  if (cleanUa) {
    app.userAgentFallback = cleanUa;
  }

  const allowedPermissions = new Set([
    'clipboard-read',
    'clipboard-sanitized-write',
    'notifications',
    'openExternal',
  ]);
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    const reqUrl = details?.requestingUrl || '';
    if (allowedPermissions.has(permission) && (isAuthPopupUrl(reqUrl) || (serverUrl && reqUrl.startsWith(serverUrl)))) {
      callback(true);
      return;
    }
    callback(false);
  });
  session.defaultSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    if (allowedPermissions.has(permission) && (!requestingOrigin || isAuthPopupUrl(requestingOrigin) || (serverUrl && requestingOrigin.startsWith(serverUrl)))) {
      return true;
    }
    return false;
  });

  setupAutoUpdater();
  buildMenu();
  try {
    const url = await startLocalServer();
    createWindow(url);
  } catch (err) {
    dialog.showErrorBox(
      'KuroShelf Startup Error',
      err instanceof Error ? err.message : 'Unable to start the KuroShelf desktop app.'
    );
    stopLocalServer();
    app.quit();
  }
});

app.on('before-quit', () => {
  stopLocalServer();
});

app.on('window-all-closed', () => {
  stopLocalServer();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
