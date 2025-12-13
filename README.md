# YouTube Music Desktop App

A fast, performant unofficial YouTube Music desktop application with no update checks.

![YouTube Music](assets/icon.png)

## ✨ Features

- ⚡ **No update checks** - Instant startup
- 🚀 **Performance optimizations** - V8 and Chromium optimizations
- 📥 **High quality downloads** - 320kbps MP3 via yt-dlp
- 🎵 **Offline playback** - Downloaded songs play instantly
- 🎨 **Custom CSS support** - Create your own theme
- 🔇 **Ad blocking** - YouTube ads are blocked
- 💾 **Window state persistence** - Remembers size and position

## 📦 Installation

### For development

```bash
# Install dependencies
npm install

# Start the app
npm start
```

### Build for Windows

```bash
npm run build:win
```

The installer will be created in the `dist/` folder.

## 🎨 Custom CSS

Edit the `custom.css` file to customize YouTube Music's appearance.

## ⚙️ Technologies

- **Electron** 28.x
- **yt-dlp** - Music downloading
- **sql.js** - Offline database
- **electron-store** - Settings persistence

## 📁 Project Structure

```
├── main.js           # Main Electron process
├── preload.js        # Secure IPC bridge
├── custom.css        # Customizable CSS
├── src/
│   ├── database.js   # SQLite database
│   ├── downloader.js # yt-dlp integration
│   ├── performance.js # Performance optimizations
│   ├── tray.js       # System tray
│   └── offline-player.js
├── renderer/         # Download manager UI
├── assets/           # Icons
└── bin/              # yt-dlp.exe
```

## 📝 License

MIT

## 👤 Developer

Burak Taşcı
