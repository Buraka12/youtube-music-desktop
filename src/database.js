const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const { ipcMain } = require('electron');

let db = null;
let dbPath = '';

async function initDatabase(userDataPath) {
    dbPath = path.join(userDataPath, 'ytmusic.db');

    // Initialize SQL.js
    const SQL = await initSqlJs();

    // Load existing database or create new one
    if (fs.existsSync(dbPath)) {
        const buffer = fs.readFileSync(dbPath);
        db = new SQL.Database(buffer);
    } else {
        db = new SQL.Database();
    }

    // Create tables
    db.run(`
    CREATE TABLE IF NOT EXISTS tracks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      videoId TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      artist TEXT,
      album TEXT,
      duration INTEGER,
      filePath TEXT NOT NULL,
      fileSize INTEGER,
      quality TEXT,
      status TEXT DEFAULT 'complete',
      downloadedAt TEXT,
      lastPlayedAt TEXT,
      playCount INTEGER DEFAULT 0,
      createdAt TEXT DEFAULT (datetime('now'))
    )
  `);

    db.run(`CREATE INDEX IF NOT EXISTS idx_tracks_videoId ON tracks(videoId)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_tracks_status ON tracks(status)`);

    db.run(`
    CREATE TABLE IF NOT EXISTS playlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      playlistId TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      trackCount INTEGER DEFAULT 0,
      syncedAt TEXT,
      createdAt TEXT DEFAULT (datetime('now'))
    )
  `);

    db.run(`
    CREATE TABLE IF NOT EXISTS playlist_tracks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      playlistId TEXT NOT NULL,
      videoId TEXT NOT NULL,
      position INTEGER,
      UNIQUE(playlistId, videoId)
    )
  `);

    // Save database periodically (60 seconds for better performance)
    setInterval(() => saveDatabase(), 60000);

    // Register IPC handlers
    setupIPCHandlers();

    console.log('Database initialized at:', dbPath);
    return db;
}

function saveDatabase() {
    if (db && dbPath) {
        try {
            const data = db.export();
            const buffer = Buffer.from(data);
            fs.writeFileSync(dbPath, buffer);
        } catch (e) {
            console.error('Failed to save database:', e);
        }
    }
}

function setupIPCHandlers() {
    ipcMain.handle('get-offline-tracks', () => {
        return getAllTracks();
    });

    ipcMain.handle('get-offline-track', (event, videoId) => {
        return getTrackByVideoId(videoId);
    });

    ipcMain.handle('is-track-offline', (event, videoId) => {
        const track = getTrackByVideoId(videoId);
        return track && track.status === 'complete' && fs.existsSync(track.filePath);
    });

    ipcMain.handle('delete-offline-track', (event, videoId) => {
        return deleteTrack(videoId);
    });
}

function addTrack(trackData) {
    const stmt = db.prepare(`
    INSERT OR REPLACE INTO tracks 
    (videoId, title, artist, album, duration, filePath, fileSize, quality, status, downloadedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

    stmt.run([
        trackData.videoId,
        trackData.title,
        trackData.artist || null,
        trackData.album || null,
        trackData.duration || null,
        trackData.filePath,
        trackData.fileSize || null,
        trackData.quality || '320kbps',
        trackData.status || 'complete',
        trackData.downloadedAt || new Date().toISOString()
    ]);

    stmt.free();
    saveDatabase();
}

function getTrackByVideoId(videoId) {
    const stmt = db.prepare('SELECT * FROM tracks WHERE videoId = ?');
    stmt.bind([videoId]);

    if (stmt.step()) {
        const row = stmt.getAsObject();
        stmt.free();
        return row;
    }

    stmt.free();
    return null;
}

function getAllTracks() {
    const results = [];
    const stmt = db.prepare('SELECT * FROM tracks WHERE status = ? ORDER BY downloadedAt DESC');
    stmt.bind(['complete']);

    while (stmt.step()) {
        results.push(stmt.getAsObject());
    }

    stmt.free();
    return results;
}

function updateTrackStatus(videoId, status) {
    db.run('UPDATE tracks SET status = ? WHERE videoId = ?', [status, videoId]);
    saveDatabase();
}

function updatePlayCount(videoId) {
    db.run(`
    UPDATE tracks 
    SET playCount = playCount + 1, lastPlayedAt = ? 
    WHERE videoId = ?
  `, [new Date().toISOString(), videoId]);
    saveDatabase();
}

function deleteTrack(videoId) {
    const track = getTrackByVideoId(videoId);

    if (track && track.filePath && fs.existsSync(track.filePath)) {
        try {
            fs.unlinkSync(track.filePath);
        } catch (e) {
            console.error('Failed to delete file:', e);
        }
    }

    db.run('DELETE FROM tracks WHERE videoId = ?', [videoId]);
    saveDatabase();
}

function searchTracks(query) {
    const results = [];
    const searchTerm = `%${query}%`;
    const stmt = db.prepare(`
    SELECT * FROM tracks 
    WHERE title LIKE ? OR artist LIKE ? 
    ORDER BY playCount DESC
    LIMIT 50
  `);
    stmt.bind([searchTerm, searchTerm]);

    while (stmt.step()) {
        results.push(stmt.getAsObject());
    }

    stmt.free();
    return results;
}

function getTrackStats() {
    const stmt = db.prepare(`
    SELECT 
      COUNT(*) as totalTracks,
      SUM(fileSize) as totalSize,
      SUM(playCount) as totalPlays
    FROM tracks WHERE status = 'complete'
  `);

    if (stmt.step()) {
        const stats = stmt.getAsObject();
        stmt.free();
        return stats;
    }

    stmt.free();
    return { totalTracks: 0, totalSize: 0, totalPlays: 0 };
}

function closeDatabase() {
    if (db) {
        saveDatabase();
        db.close();
        db = null;
    }
}

module.exports = {
    initDatabase,
    addTrack,
    getTrackByVideoId,
    getAllTracks,
    updateTrackStatus,
    updatePlayCount,
    deleteTrack,
    searchTracks,
    getTrackStats,
    closeDatabase,
    saveDatabase
};
