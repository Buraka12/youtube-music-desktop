const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { ipcMain, app } = require('electron');
const { addTrack, getTrackByVideoId, updateTrackStatus } = require('./database');

let downloadPath = '';
let ytdlpPath = '';
let activeDownloads = new Map();

async function initDownloader(defaultDownloadPath) {
    downloadPath = defaultDownloadPath;

    // Ensure download directory exists
    if (!fs.existsSync(downloadPath)) {
        fs.mkdirSync(downloadPath, { recursive: true });
    }

    // Find yt-dlp executable
    ytdlpPath = await findYtDlp();

    if (!ytdlpPath) {
        console.warn('yt-dlp not found. Download feature will be disabled.');
        console.log('Please install yt-dlp: https://github.com/yt-dlp/yt-dlp#installation');
    }

    // Register IPC handlers
    setupIPCHandlers();

    return { ytdlpPath, downloadPath };
}

async function findYtDlp() {
    // Check bundled binary first
    const bundledPath = path.join(process.resourcesPath || __dirname, 'bin', 'yt-dlp.exe');
    if (fs.existsSync(bundledPath)) {
        return bundledPath;
    }

    // Check in app directory
    const appPath = path.join(__dirname, '..', 'bin', 'yt-dlp.exe');
    if (fs.existsSync(appPath)) {
        return appPath;
    }

    // Check system PATH
    const { execSync } = require('child_process');
    try {
        const result = execSync('where yt-dlp', { encoding: 'utf8' });
        const foundPath = result.trim().split('\n')[0];
        if (fs.existsSync(foundPath)) {
            return foundPath;
        }
    } catch (e) {
        // Not found in PATH
    }

    return null;
}

function setupIPCHandlers() {
    ipcMain.handle('download-track', async (event, { videoId, title, artist }) => {
        return await downloadTrack(videoId, title, artist, event.sender);
    });

    ipcMain.handle('download-playlist', async (event, playlistId) => {
        return await downloadPlaylist(playlistId, event.sender);
    });

    ipcMain.handle('get-download-progress', () => {
        const progress = {};
        activeDownloads.forEach((value, key) => {
            progress[key] = value;
        });
        return progress;
    });

    ipcMain.handle('cancel-download', (event, videoId) => {
        const download = activeDownloads.get(videoId);
        if (download && download.process) {
            download.process.kill();
            activeDownloads.delete(videoId);
            return true;
        }
        return false;
    });
}

async function downloadTrack(videoId, title, artist, sender) {
    if (!ytdlpPath) {
        return { success: false, error: 'yt-dlp not found. Please install yt-dlp.' };
    }

    if (activeDownloads.has(videoId)) {
        return { success: false, error: 'Download already in progress' };
    }

    // Check if already downloaded
    const existingTrack = getTrackByVideoId(videoId);
    if (existingTrack && existingTrack.status === 'complete' && fs.existsSync(existingTrack.filePath)) {
        return { success: true, message: 'Already downloaded', filePath: existingTrack.filePath };
    }

    const sanitizedTitle = sanitizeFilename(`${artist} - ${title}`);
    const outputPath = path.join(downloadPath, `${sanitizedTitle}.%(ext)s`);

    // yt-dlp arguments for highest quality audio
    const args = [
        `https://music.youtube.com/watch?v=${videoId}`,
        '-x',  // Extract audio
        '--audio-format', 'mp3',
        '--audio-quality', '0',  // Best quality (320kbps for mp3)
        '-o', outputPath,
        '--no-playlist',
        '--embed-thumbnail',
        '--embed-metadata',
        '--progress',
        '--newline',
        '--no-warnings'
    ];

    return new Promise((resolve) => {
        const downloadProcess = spawn(ytdlpPath, args);
        let lastProgress = 0;
        let finalFilePath = '';

        activeDownloads.set(videoId, {
            process: downloadProcess,
            progress: 0,
            title,
            artist
        });

        downloadProcess.stdout.on('data', (data) => {
            const output = data.toString();

            // Parse progress
            const progressMatch = output.match(/(\d+\.?\d*)%/);
            if (progressMatch) {
                const progress = parseFloat(progressMatch[1]);
                if (progress !== lastProgress) {
                    lastProgress = progress;
                    activeDownloads.get(videoId).progress = progress;
                    sender.send('download-progress', { videoId, progress, title, artist });
                }
            }

            // Parse destination
            const destMatch = output.match(/Destination: (.+)/);
            if (destMatch) {
                finalFilePath = destMatch[1].trim();
            }

            // Parse merged file path
            const mergeMatch = output.match(/Merging formats into "(.+)"/);
            if (mergeMatch) {
                finalFilePath = mergeMatch[1].trim();
            }
        });

        downloadProcess.stderr.on('data', (data) => {
            console.error('yt-dlp error:', data.toString());
        });

        downloadProcess.on('close', (code) => {
            activeDownloads.delete(videoId);

            if (code === 0) {
                // Find the actual file (yt-dlp replaces %(ext)s with actual extension)
                if (!finalFilePath) {
                    const possiblePath = path.join(downloadPath, `${sanitizedTitle}.mp3`);
                    if (fs.existsSync(possiblePath)) {
                        finalFilePath = possiblePath;
                    }
                }

                // Save to database
                addTrack({
                    videoId,
                    title,
                    artist,
                    filePath: finalFilePath,
                    status: 'complete',
                    quality: '320kbps',
                    downloadedAt: new Date().toISOString()
                });

                sender.send('download-complete', { videoId, title, artist, filePath: finalFilePath });
                resolve({ success: true, filePath: finalFilePath });
            } else {
                sender.send('download-error', { videoId, error: `Download failed with code ${code}` });
                resolve({ success: false, error: `Download failed with code ${code}` });
            }
        });

        downloadProcess.on('error', (err) => {
            activeDownloads.delete(videoId);
            sender.send('download-error', { videoId, error: err.message });
            resolve({ success: false, error: err.message });
        });
    });
}

async function downloadPlaylist(playlistId, sender) {
    // TODO: Implement playlist download using ytmusicapi or yt-dlp
    return { success: false, error: 'Playlist download not yet implemented' };
}

function sanitizeFilename(filename) {
    return filename
        .replace(/[<>:"/\\|?*]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .substring(0, 200);
}

module.exports = {
    initDownloader,
    downloadTrack,
    downloadPlaylist
};
