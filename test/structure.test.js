const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { commands } = require('../commands/definitions');

test('bootstrap delegates startup and preserves all registered commands', () => {
    const entry = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8');
    const names = commands.map(command => command.name);

    assert.match(entry, /require\('\.\/app'\)\.startBot\(\)/);
    assert.equal(names.length, 21);
    for (const name of [
        'v-play', 'v-playfile', 'v-skip', 'v-pause', 'v-resume', 'v-stop',
        'v-queue', 'v-volume', 'v-join', 'v-leave', 'v-files', 'v-local',
        'v-localqueue', 'v-playlists', 'v-playlist', 'v-shuffle', 'v-loop',
        'v-ghiceste', 'v-clasament', 'v-stopghicit', 'v-ping'
    ]) assert.ok(names.includes(name), `missing command /${name}`);
});
