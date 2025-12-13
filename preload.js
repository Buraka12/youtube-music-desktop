const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('ytmAPI', {
  // Download functionality
  downloadTrack: (videoId, title, artist) => ipcRenderer.invoke('download-track', { videoId, title, artist }),
  downloadPlaylist: (playlistId) => ipcRenderer.invoke('download-playlist', playlistId),
  getDownloadProgress: () => ipcRenderer.invoke('get-download-progress'),
  cancelDownload: (videoId) => ipcRenderer.invoke('cancel-download', videoId),

  // Offline playback
  getOfflineTracks: () => ipcRenderer.invoke('get-offline-tracks'),
  getOfflineTrack: (videoId) => ipcRenderer.invoke('get-offline-track', videoId),
  isTrackOffline: (videoId) => ipcRenderer.invoke('is-track-offline', videoId),
  deleteOfflineTrack: (videoId) => ipcRenderer.invoke('delete-offline-track', videoId),

  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  setSetting: (key, value) => ipcRenderer.invoke('set-setting', key, value),
  getDownloadPath: () => ipcRenderer.invoke('get-download-path'),
  setDownloadPath: (path) => ipcRenderer.invoke('set-download-path', path),

  // Events
  onDownloadProgress: (callback) => {
    ipcRenderer.on('download-progress', (event, data) => callback(data));
  },
  onDownloadComplete: (callback) => {
    ipcRenderer.on('download-complete', (event, data) => callback(data));
  },
  onDownloadError: (callback) => {
    ipcRenderer.on('download-error', (event, data) => callback(data));
  },

  // Playback info (send to main for tray updates)
  sendPlaybackInfo: (info) => ipcRenderer.send('playback-info', info)
});

// Inject custom scripts after page load
window.addEventListener('DOMContentLoaded', () => {
  // Inject CSS for better performance and custom styling
  const style = document.createElement('style');
  style.textContent = `
    /* Disable animations for better performance */
    .ytmusic-app-layout-::before,
    .ytmusic-app-layout-::after {
      animation: none !important;
    }
    
    /* Download button indicator */
    .ytm-download-indicator {
      position: absolute;
      bottom: 4px;
      right: 4px;
      width: 16px;
      height: 16px;
      background: #1db954;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    
    .ytm-download-indicator::before {
      content: '✓';
      color: white;
      font-size: 10px;
      font-weight: bold;
    }
    
    /* Custom scrollbar */
    ::-webkit-scrollbar {
      width: 8px;
    }
    ::-webkit-scrollbar-track {
      background: #1a1a1a;
    }
    ::-webkit-scrollbar-thumb {
      background: #333;
      border-radius: 4px;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: #444;
    }
  `;
  document.head.appendChild(style);

  // Track current playback for tray updates
  const observePlayback = () => {
    const titleEl = document.querySelector('.title.ytmusic-player-bar');
    const artistEl = document.querySelector('.byline.ytmusic-player-bar');
    const videoEl = document.querySelector('video');

    if (titleEl && artistEl && videoEl) {
      const info = {
        title: titleEl.textContent || 'Unknown',
        artist: artistEl.textContent || 'Unknown',
        isPlaying: !videoEl.paused,
        currentTime: videoEl.currentTime,
        duration: videoEl.duration
      };
      window.ytmAPI.sendPlaybackInfo(info);
    }
  };

  // Observe playback changes (reduced frequency for better performance)
  setInterval(observePlayback, 2000);

  // Add keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target.tagName !== 'INPUT') {
      e.preventDefault();
      const playButton = document.querySelector('.play-pause-button');
      if (playButton) playButton.click();
    }
  });

  console.log('YouTube Music Desktop - Custom Build Loaded');
});
