// Simple test to verify yt-dlp is available
const { execSync } = require('child_process');
const path = require('path');

const ytdlpPath = path.join(__dirname, '..', 'bin', 'yt-dlp.exe');

try {
    const result = execSync(`"${ytdlpPath}" --version`, { encoding: 'utf8' });
    console.log('✓ yt-dlp found, version:', result.trim());
    console.log('✓ Download functionality ready');
    process.exit(0);
} catch (e) {
    console.error('✗ yt-dlp not found or error:', e.message);
    process.exit(1);
}
