const { ipcMain, dialog, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const { getTrackByVideoId, updatePlayCount } = require('./database');

let offlinePlayer = null;
let currentTrack = null;

function initOfflinePlayer(mainWindow) {
    offlinePlayer = mainWindow;
    setupIPCHandlers();
}

function setupIPCHandlers() {
    // Check if a track is available offline and intercept playback
    ipcMain.handle('check-offline-playback', async (event, videoId) => {
        const track = getTrackByVideoId(videoId);

        if (track && track.status === 'complete' && fs.existsSync(track.filePath)) {
            return {
                isOffline: true,
                filePath: track.filePath,
                title: track.title,
                artist: track.artist
            };
        }

        return { isOffline: false };
    });

    // Play offline track
    ipcMain.handle('play-offline-track', async (event, videoId) => {
        const track = getTrackByVideoId(videoId);

        if (!track || !fs.existsSync(track.filePath)) {
            return { success: false, error: 'Track not found' };
        }

        currentTrack = track;
        updatePlayCount(videoId);

        // Return file path for the renderer to play
        return {
            success: true,
            filePath: track.filePath,
            track: {
                title: track.title,
                artist: track.artist,
                duration: track.duration
            }
        };
    });

    // Get file path for audio element
    ipcMain.handle('get-audio-file-path', async (event, videoId) => {
        const track = getTrackByVideoId(videoId);

        if (track && fs.existsSync(track.filePath)) {
            // Return as file:// URL for audio element
            return `file://${track.filePath.replace(/\\/g, '/')}`;
        }

        return null;
    });
}

// Inject offline playback script into the page
function injectOfflinePlaybackScript(webContents) {
    webContents.executeJavaScript(`
    (function() {
      // Store original audio handling
      const originalAudio = window.Audio;
      
      // Override to check for offline tracks
      window.checkOfflinePlayback = async function(videoId) {
        try {
          const result = await window.ytmAPI.getOfflineTrack(videoId);
          return result;
        } catch (e) {
          return null;
        }
      };
      
      // Intercept video element to check for offline content
      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === 'attributes' && mutation.attributeName === 'src') {
            const video = mutation.target;
            if (video.tagName === 'VIDEO') {
              const src = video.src;
              // Extract video ID from URL if possible
              const match = src.match(/[?&]v=([^&]+)/);
              if (match) {
                const videoId = match[1];
                // Check if we have an offline version
                window.checkOfflinePlayback(videoId).then(track => {
                  if (track && track.filePath) {
                    console.log('Offline track available:', track.title);
                    // Could switch to offline version here
                  }
                });
              }
            }
          }
        });
      });
      
      // Observe the video element for source changes
      const videoElement = document.querySelector('video');
      if (videoElement) {
        observer.observe(videoElement, { attributes: true });
      }
      
      console.log('Offline playback interceptor loaded');
    })();
  `);
}

module.exports = {
    initOfflinePlayer,
    injectOfflinePlaybackScript
};
