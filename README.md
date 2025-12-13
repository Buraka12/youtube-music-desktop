# YouTube Music Desktop App

Hızlı, performanslı ve güncelleme kontrolü olmayan resmi olmayan YouTube Music masaüstü uygulaması.

![YouTube Music](assets/icon.png)

## ✨ Özellikler

- ⚡ **Güncelleme kontrolü yok** - Anında başlangıç
- 🚀 **Performans optimizasyonları** - V8 ve Chromium optimizasyonları
- 📥 **Yüksek kalite indirme** - yt-dlp ile 320kbps MP3
- 🎵 **Offline oynatma** - İndirilen şarkılar anında çalıyor
- 🎨 **Custom CSS desteği** - Kendi temanızı oluşturun
- 🔇 **Reklam engelleme** - YouTube reklamları engelleniyor
- 💾 **Pencere durumu kaydetme** - Son boyut ve konum hatırlanıyor

## 📦 Kurulum

### Geliştirme için

```bash
# Bağımlılıkları kur
npm install

# Uygulamayı başlat
npm start
```

### Windows için build

```bash
npm run build:win
```

Kurulum dosyası `dist/` klasöründe oluşturulacak.

## 🎨 Custom CSS

`custom.css` dosyasını düzenleyerek YouTube Music'in görünümünü özelleştirebilirsiniz.

## ⚙️ Teknolojiler

- **Electron** 28.x
- **yt-dlp** - Müzik indirme
- **sql.js** - Offline veritabanı
- **electron-store** - Ayar kaydetme

## 📁 Proje Yapısı

```
├── main.js           # Ana Electron işlemi
├── preload.js        # Güvenli IPC köprüsü
├── custom.css        # Özelleştirilebilir CSS
├── src/
│   ├── database.js   # SQLite veritabanı
│   ├── downloader.js # yt-dlp entegrasyonu
│   ├── performance.js # Performans optimizasyonları
│   ├── tray.js       # Sistem tepsisi
│   └── offline-player.js
├── renderer/         # İndirme yöneticisi UI
├── assets/           # İkonlar
└── bin/              # yt-dlp.exe
```

## 📝 Lisans

MIT

## 👤 Geliştirici

Burak Taşcı
