const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { fileURLToPath } = require('node:url');
const { FilePlugin } = require('@distube/file');
const { formatDuration } = require('distube');
const { createFileStreamUrl } = require('./file-stream-server');

function probeDuration(ffmpegPath, filePath) {
    return new Promise((resolve, reject) => {
        const probe = spawn(ffmpegPath, ['-hide_banner', '-i', filePath], {
            windowsHide: true,
            stdio: ['ignore', 'ignore', 'pipe']
        });
        let stderr = '';
        let settled = false;
        const finish = (error, output = '') => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            if (error) reject(error);
            else resolve(output);
        };
        const timeout = setTimeout(() => probe.kill(), 10000);
        probe.stderr.setEncoding('utf8');
        probe.stderr.on('data', chunk => { stderr += chunk; });
        probe.once('error', error => finish(error));
        probe.once('close', () => finish(null, stderr));
    });
}

class LocalFilePlugin extends FilePlugin {
    constructor(ffmpegPath) {
        super();
        this.ffmpegPath = ffmpegPath;
    }

    async resolve(url, options = {}) {
        const song = super.resolve(url, options);
        const filePath = fileURLToPath(url);
        if (!fs.existsSync(filePath)) throw new Error('Audio file is unavailable.');

        const output = await probeDuration(this.ffmpegPath, filePath);
        const duration = output.match(/Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/);

        if (duration) {
            song.duration = Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3]);
            song.formattedDuration = song.isLive ? 'Live' : formatDuration(song.duration);
        }

        return song;
    }

    getStreamURL(song) {
        return createFileStreamUrl(fileURLToPath(song.url));
    }
}

module.exports = { LocalFilePlugin };
