/**
 * Performance optimizations for the YouTube Music Desktop App
 * These settings help reduce lag and improve responsiveness
 */

const fs = require('fs');
const path = require('path');

// Load custom CSS if exists
function loadCustomCSS() {
  const customCSSPath = path.join(__dirname, '..', 'custom.css');
  try {
    if (fs.existsSync(customCSSPath)) {
      return fs.readFileSync(customCSSPath, 'utf8');
    }
  } catch (e) {
    console.error('Failed to load custom CSS:', e);
  }
  return '';
}

function applyPerformanceOptimizations(mainWindow) {
  if (!mainWindow || !mainWindow.webContents) return;

  const webContents = mainWindow.webContents;

  // Inject performance optimizations directly into the page
  webContents.on('dom-ready', () => {
    // Disable unnecessary animations and transitions for better performance
    webContents.insertCSS(`
      /* Reduce motion for better performance */
      @media (prefers-reduced-motion: reduce) {
        * {
          animation-duration: 0.01ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.01ms !important;
        }
      }
      
      /* Optimize rendering */
      .ytmusic-player-bar,
      .ytmusic-app-layout {
        will-change: auto;
        contain: layout style;
      }
      
      /* Reduce repaints on scroll */
      ytmusic-section-list-renderer {
        contain: content;
      }
      
      /* Disable expensive blur effects */
      .blur-overlay {
        backdrop-filter: none !important;
      }
    `);

    // Load and inject custom CSS
    const customCSS = loadCustomCSS();
    if (customCSS) {
      webContents.insertCSS(customCSS);
      console.log('Custom CSS loaded successfully');
    }

    // JavaScript performance optimizations
    webContents.executeJavaScript(`
      // Debounce function for scroll handlers
      function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
          const later = () => {
            clearTimeout(timeout);
            func(...args);
          };
          clearTimeout(timeout);
          timeout = setTimeout(later, wait);
        };
      }

      // Scroll event optimization removed as it causes issues with virtual scrolling
      // const originalAddEventListener...

      // Disable service worker for faster loads (optional)
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then(registrations => {
          registrations.forEach(registration => {
            // Don't unregister - just log
            console.log('Service Worker found:', registration.scope);
          });
        });
      }

      // Preconnect to YouTube servers
      ['https://www.youtube.com', 'https://music.youtube.com', 'https://i.ytimg.com'].forEach(url => {
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = url;
        document.head.appendChild(link);
      });

      console.log('Performance optimizations applied');
    `);
  });

  // Memory management - clear cache periodically (45 minutes)
  setInterval(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      webContents.session.clearCache().catch(() => { });
    }
  }, 45 * 60 * 1000);

  // Enable lazy loading for images
  webContents.executeJavaScript(`
    document.querySelectorAll('img').forEach(img => {
      if (!img.loading) img.loading = 'lazy';
    });
  `).catch(() => { });

  // Optimize WebContents settings
  webContents.setAudioMuted(false);
  webContents.setBackgroundThrottling(false);
}

function getPerformanceMetrics(mainWindow) {
  if (!mainWindow || !mainWindow.webContents) return null;

  return mainWindow.webContents.executeJavaScript(`
    ({
      memory: performance.memory ? {
        usedJSHeapSize: performance.memory.usedJSHeapSize,
        totalJSHeapSize: performance.memory.totalJSHeapSize
      } : null,
      timing: performance.timing ? {
        loadComplete: performance.timing.loadEventEnd - performance.timing.navigationStart,
        domReady: performance.timing.domContentLoadedEventEnd - performance.timing.navigationStart
      } : null
    })
  `);
}

module.exports = {
  applyPerformanceOptimizations,
  getPerformanceMetrics
};
