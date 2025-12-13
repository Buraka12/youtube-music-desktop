const { app, BrowserWindow, ipcMain, session, Menu, nativeImage, net } = require('electron');
const path = require('path');
const Store = require('electron-store');
const { initTray, updateTrayTooltip } = require('./src/tray');
const { initDatabase } = require('./src/database');
const { initDownloader } = require('./src/downloader');
const { applyPerformanceOptimizations } = require('./src/performance');

// Disable hardware acceleration issues on some systems
// app.disableHardwareAcceleration(); // Uncomment if you have GPU issues

// Performance: Disable background throttling
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

// GPU acceleration
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');

// Additional V8 and Chromium optimizations
app.commandLine.appendSwitch('enable-features', 'VaapiVideoDecoder');
app.commandLine.appendSwitch('disable-features', 'UseChromeOSDirectVideoDecoder');
app.commandLine.appendSwitch('enable-accelerated-2d-canvas');
app.commandLine.appendSwitch('enable-accelerated-video-decode');
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=512 --optimize-for-size');

// Store for settings
const store = new Store({
  defaults: {
    windowBounds: { width: 1280, height: 800 },
    windowPosition: null,
    volume: 1.0,
    lastUrl: 'https://music.youtube.com',
    downloadPath: path.join(app.getPath('music'), 'YouTube Music'),
    downloadQuality: 'best' // best, high, medium
  }
});

let mainWindow = null;
let tray = null;
let isQuitting = false;

// Single instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

// Quick internet check (fast, non-blocking)
function isOnline() {
  return net.isOnline();
}

async function createWindow() {
  const windowBounds = store.get('windowBounds');
  const windowPosition = store.get('windowPosition');

  mainWindow = new BrowserWindow({
    width: windowBounds.width,
    height: windowBounds.height,
    x: windowPosition?.x,
    y: windowPosition?.y,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#0f0f0f',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    show: false, // Don't show until ready
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
      // Performance optimizations
      backgroundThrottling: false,
      enableBlinkFeatures: 'CSSColorSchemeUARendering',
      spellcheck: false
    }
  });

  // Remove menu bar for cleaner look
  mainWindow.setMenuBarVisibility(false);

  // Apply ad blocking
  await setupAdBlocking();

  // FAST START: Show window immediately with loading screen approach
  // Instead of waiting for ready-to-show, we show quickly
  const showWindowTimeout = setTimeout(() => {
    if (mainWindow && !mainWindow.isVisible()) {
      mainWindow.show();
    }
  }, 500); // Show window after 500ms max, even if not fully loaded

  // Check internet status first
  const online = isOnline();

  // Load YouTube Music - go directly to downloads if offline
  let targetUrl = store.get('lastUrl');
  if (!online) {
    // Offline: Go directly to downloads page (YouTube Music's offline content)
    targetUrl = 'https://music.youtube.com/library/downloads';
    console.log('No internet connection - going directly to downloads page');
  }

  // Set shorter timeout for page load
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.log(`Failed to load: ${errorDescription} (${errorCode}) loading '${validatedURL}'`);

    // If main page fails, try downloads page (offline content)
    if (!validatedURL.includes('/library/downloads') && errorCode === -106) {
      // ERR_INTERNET_DISCONNECTED
      console.log('Redirecting to downloads page for offline access');
      mainWindow.loadURL('https://music.youtube.com/library/downloads');
    }
  });

  mainWindow.loadURL(targetUrl);

  // Show window when ready (prevents white flash) - but we already have a timeout above
  mainWindow.once('ready-to-show', () => {
    clearTimeout(showWindowTimeout);
    if (!mainWindow.isVisible()) {
      mainWindow.show();
    }
    applyPerformanceOptimizations(mainWindow);
  });

  // Save window position and size on close or hide
  const saveWindowState = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      const bounds = mainWindow.getBounds();
      store.set('windowBounds', { width: bounds.width, height: bounds.height });
      store.set('windowPosition', { x: bounds.x, y: bounds.y });
    }
  };

  mainWindow.on('close', (event) => {
    saveWindowState();
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      return;
    }
  });

  // Also save on resize and move
  mainWindow.on('resized', saveWindowState);
  mainWindow.on('moved', saveWindowState);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Save URL when navigating
  mainWindow.webContents.on('did-navigate', (event, url) => {
    if (url.startsWith('https://music.youtube.com')) {
      store.set('lastUrl', url);
    }
  });

  // Handle new window requests (open in same window)
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://music.youtube.com') || url.startsWith('https://accounts.google.com')) {
      mainWindow.loadURL(url);
    }
    return { action: 'deny' };
  });

  // Initialize tray
  tray = initTray(mainWindow, store);

  // Listen for playback info from renderer
  ipcMain.on('playback-info', (event, info) => {
    updateTrayTooltip(tray, info);
  });

  return mainWindow;
}

async function setupAdBlocking() {
  // Block ads and tracking
  const adBlockPatterns = [
    '*://*.doubleclick.net/*',
    '*://googleads.g.doubleclick.net/*',
    '*://*.googlesyndication.com/*',
    '*://pagead2.googlesyndication.com/*',
    '*://www.google-analytics.com/*',
    '*://analytics.youtube.com/*',
    '*://ad.youtube.com/*',
    '*://ads.youtube.com/*',
    '*://*.youtube.com/api/stats/ads*',
    '*://*.youtube.com/pagead/*',
    '*://*.youtube.com/ptracking*',
    '*://*.youtube.com/get_midroll*'
  ];

  const filter = { urls: adBlockPatterns };

  session.defaultSession.webRequest.onBeforeRequest(filter, (details, callback) => {
    callback({ cancel: true });
  });
}

// App lifecycle
app.whenReady().then(async () => {
  // Initialize database
  await initDatabase(app.getPath('userData'));

  // Initialize downloader
  await initDownloader(store.get('downloadPath'));

  // Create main window
  await createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else if (mainWindow) {
      mainWindow.show();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers
ipcMain.handle('get-download-path', () => store.get('downloadPath'));
ipcMain.handle('set-download-path', (event, newPath) => {
  store.set('downloadPath', newPath);
  return true;
});
ipcMain.handle('get-settings', () => store.store);
ipcMain.handle('set-setting', (event, key, value) => {
  store.set(key, value);
  return true;
});
