const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { LocalFilePlugin } = require('../plugins/local-file-plugin');

test('local file stream supports spaces, diacritics, and byte ranges', async () => {
    const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'music path '));
    const file = path.join(folder, 'Muzică & Mix.mp3');
    const contents = Buffer.from('local audio data with spaces and diacritics');
    await fs.writeFile(file, contents);

    try {
        const plugin = new LocalFilePlugin(process.env.FFMPEG_PATH?.trim() || 'ffmpeg');
        const streamUrl = await plugin.getStreamURL({ url: pathToFileURL(file).href });
        const url = new URL(streamUrl);

        assert.equal(url.protocol, 'http:');
        assert.equal(url.hostname, '127.0.0.1');

        const fullResponse = await fetch(streamUrl);
        assert.equal(fullResponse.status, 200);
        assert.deepEqual(Buffer.from(await fullResponse.arrayBuffer()), contents);

        const rangeResponse = await fetch(streamUrl, { headers: { Range: 'bytes=0-8' } });
        assert.equal(rangeResponse.status, 206);
        assert.deepEqual(Buffer.from(await rangeResponse.arrayBuffer()), contents.subarray(0, 9));
    } finally {
        await fs.rm(folder, { recursive: true, force: true });
    }
});
