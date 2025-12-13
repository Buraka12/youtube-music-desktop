const { Tray, Menu, nativeImage, app } = require('electron');
const path = require('path');

let tray = null;
let mainWindow = null;
let store = null;

function initTray(window, appStore) {
    mainWindow = window;
    store = appStore;

    // Create tray icon
    const iconPath = path.join(__dirname, '..', 'assets', 'tray.png');
    let trayIcon;

    try {
        trayIcon = nativeImage.createFromPath(iconPath);
        if (trayIcon.isEmpty()) {
            // Create a default icon if file doesn't exist
            trayIcon = createDefaultIcon();
        }
    } catch (e) {
        trayIcon = createDefaultIcon();
    }

    tray = new Tray(trayIcon.resize({ width: 16, height: 16 }));
    tray.setToolTip('YouTube Music');

    // Update context menu
    updateTrayMenu();

    // Double-click to show window
    tray.on('double-click', () => {
        if (mainWindow) {
            if (mainWindow.isVisible()) {
                mainWindow.hide();
            } else {
                mainWindow.show();
                mainWindow.focus();
            }
        }
    });

    return tray;
}

function createDefaultIcon() {
    // Create a simple red circle icon as default
    const size = 32;
    const canvas = Buffer.alloc(size * size * 4);

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4;
            const dx = x - size / 2;
            const dy = y - size / 2;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < size / 2 - 2) {
                // Red circle
                canvas[idx] = 255;     // R
                canvas[idx + 1] = 0;   // G
                canvas[idx + 2] = 0;   // B
                canvas[idx + 3] = 255; // A
            } else {
                canvas[idx + 3] = 0;   // Transparent
            }
        }
    }

    return nativeImage.createFromBuffer(canvas, { width: size, height: size });
}

function updateTrayMenu(playbackInfo = null) {
    const isPlaying = playbackInfo?.isPlaying || false;
    const trackInfo = playbackInfo
        ? `${playbackInfo.title}\n${playbackInfo.artist}`
        : 'YouTube Music';

    const contextMenu = Menu.buildFromTemplate([
        {
            label: trackInfo,
            enabled: false
        },
        { type: 'separator' },
        {
            label: isPlaying ? '⏸ Pause' : '▶ Play',
            click: () => {
                if (mainWindow) {
                    mainWindow.webContents.executeJavaScript(`
            document.querySelector('.play-pause-button')?.click();
          `);
                }
            }
        },
        {
            label: '⏮ Previous',
            click: () => {
                if (mainWindow) {
                    mainWindow.webContents.executeJavaScript(`
            document.querySelector('.previous-button')?.click();
          `);
                }
            }
        },
        {
            label: '⏭ Next',
            click: () => {
                if (mainWindow) {
                    mainWindow.webContents.executeJavaScript(`
            document.querySelector('.next-button')?.click();
          `);
                }
            }
        },
        { type: 'separator' },
        {
            label: 'Show Window',
            click: () => {
                if (mainWindow) {
                    mainWindow.show();
                    mainWindow.focus();
                }
            }
        },
        {
            label: 'Hide Window',
            click: () => {
                if (mainWindow) {
                    mainWindow.hide();
                }
            }
        },
        { type: 'separator' },
        {
            label: 'Quit',
            click: () => {
                app.quit();
            }
        }
    ]);

    tray.setContextMenu(contextMenu);
}

function updateTrayTooltip(trayInstance, playbackInfo) {
    if (!trayInstance || !playbackInfo) return;

    const tooltip = playbackInfo.title
        ? `${playbackInfo.title} - ${playbackInfo.artist}`
        : 'YouTube Music';

    trayInstance.setToolTip(tooltip);
    updateTrayMenu(playbackInfo);
}

module.exports = {
    initTray,
    updateTrayTooltip
};
