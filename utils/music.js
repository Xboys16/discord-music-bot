const fs = require('node:fs');
const path = require('node:path');

function normalizeGuessText(value) {
    return String(value || '')
        .replace(/\.(mp3|wav|flac|m4a|ogg|opus)\s*$/i, '')
        .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
        .replace(/[\u0219\u015F]/gi, 's')
        .replace(/[\u021B\u0163]/gi, 't')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .replace(/\s+/g, ' ');
}

function getGuessAliases(filePath) {
    const filename = path.basename(filePath).replace(/\.(mp3|wav|flac|m4a|ogg|opus)$/i, '');
    const aliases = new Set([normalizeGuessText(filename)]);
    const separator = filename.match(/\s[-\u2013\u2014]\s/);
    if (separator && separator.index !== undefined) {
        aliases.add(normalizeGuessText(filename.slice(separator.index + separator[0].length)));
    }
    aliases.delete('');
    return aliases;
}

function getGuessDisplayTitle(filePath) {
    let title = path.basename(filePath).replace(/\.(mp3|wav|flac|m4a|ogg|opus)$/i, '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim();
    const separator = title.match(/\s[-\u2013\u2014]\s/);
    if (separator && separator.index !== undefined) title = title.slice(separator.index + separator[0].length).trim();
    return title;
}

function getAllAudioFiles(folder) {
    if (!fs.existsSync(folder)) return [];
    const files = [];
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
        const fullPath = path.join(folder, entry.name);
        if (entry.isDirectory()) files.push(...getAllAudioFiles(fullPath));
        else if (entry.isFile() && AUDIO_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) files.push(fullPath);
    }
    return files;
}

function getLocalSongs(musicFolder) {
    if (!fs.existsSync(musicFolder) || !fs.statSync(musicFolder).isDirectory()) return [];
    return fs.readdirSync(musicFolder, { withFileTypes: true })
        .filter(file =>
            file.isFile() &&
            file.name.toLowerCase().endsWith('.mp3')
        )
        .map(file => file.name);
}

const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.flac', '.m4a', '.ogg', '.opus']);
function getPlaylists(musicFolder) {
    if (!fs.existsSync(musicFolder)) return [];
    return fs.readdirSync(musicFolder, { withFileTypes: true })
        .filter(entry => entry.isDirectory())
        .map(entry => entry.name);
}
function getPlaylistSongs(musicFolder, name) {
    const folder = path.resolve(musicFolder, name);
    if (path.dirname(folder) !== path.resolve(musicFolder)) return [];
    return fs.readdirSync(folder, { withFileTypes: true })
        .filter(entry => entry.isFile() && AUDIO_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
        .map(entry => path.join(folder, entry.name));
}
function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function shuffleSongs(songs, avoidFirst = null) {
    const shuffled = [...songs];
    for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; }
    if (shuffled.length > 1 && avoidFirst && shuffled[0] === avoidFirst) { const j = 1 + Math.floor(Math.random() * (shuffled.length - 1)); [shuffled[0], shuffled[j]] = [shuffled[j], shuffled[0]]; }
    return shuffled;
}

module.exports = {
    AUDIO_EXTENSIONS,
    normalizeGuessText,
    getGuessAliases,
    getGuessDisplayTitle,
    getAllAudioFiles,
    getLocalSongs,
    getPlaylists,
    getPlaylistSongs,
    formatTime,
    shuffleSongs
};
