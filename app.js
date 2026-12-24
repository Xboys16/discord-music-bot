const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const {
    Client,
    GatewayIntentBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    TextDisplayBuilder,
    MessageFlags
} = require('discord.js');


const { DisTube } = require('distube');
const { YouTubePlugin } = require('@distube/youtube');
const ffmpegPath = process.env.FFMPEG_PATH?.trim() || 'ffmpeg';
const { LocalFilePlugin } = require('./plugins/local-file-plugin');

const localFilePlugin = new LocalFilePlugin(ffmpegPath);

const TOKEN = process.env.DISCORD_TOKEN;
const GUILD_ID = process.env.GUILD_ID?.trim();

const MUSIC_FOLDER = path.join(__dirname, 'music');
fs.mkdirSync(MUSIC_FOLDER, { recursive: true });
const UPLOAD_FOLDER = path.join(os.tmpdir(), 'discord-bot-uploads');
const GUESS_SCORE_FILE = path.join(__dirname, 'guess-scores.json');
const MAX_FILE_SIZE = 25 * 1024 * 1024;

let guessScores = {};
try {
    if (fs.existsSync(GUESS_SCORE_FILE)) guessScores = JSON.parse(fs.readFileSync(GUESS_SCORE_FILE, 'utf8'));
} catch (error) {
    console.error('Could not read the saved score table:', error);
    guessScores = {};
}

const {
    normalizeGuessText,
    getGuessAliases,
    getGuessDisplayTitle,
    getAllAudioFiles,
    getLocalSongs: listLocalSongs,
    getPlaylists: listPlaylists,
    getPlaylistSongs: listPlaylistSongs,
    formatTime,
    shuffleSongs
} = require('./utils/music');
const { isExpiredInteraction, logError } = require('./utils/interaction-errors');

const playbackChannels = new Map();
const playlistContexts = new Map();
const loopModes = new Map();
const nowPlayingMessages = new Map();
const nowPlayingUpdates = new Map();
const guessGames = new Map();
function setQueueLoop(queue, mode) {
    if (mode === 'playlist' && (!playlistContexts.get(queue.id) || playlistContexts.get(queue.id).urls.length < 2)) return false;
    queue.repeatMode = mode === 'song' ? 1 : mode === 'queue' ? 2 : 0;
    loopModes.set(queue.id, mode);
    return true;
}
function clearPlaylistPlayback(guildId) { playlistContexts.delete(guildId); loopModes.delete(guildId); }
function deleteNowPlaying(guildId) {
    nowPlayingMessages.get(guildId)?.delete().catch(() => {});
    nowPlayingMessages.delete(guildId);
}
async function skipQueueSong(queue) {
    const skippedSong = queue.songs[0]; const playlist = playlistContexts.get(queue.id); const shouldRequeue = playlist?.urls.includes(skippedSong?.url);
    const nextSong = await queue.skip();
    if (shouldRequeue) { const lowestPosition = queue.songs.length > 1 ? 2 : 1; const position = lowestPosition + Math.floor(Math.random() * (queue.songs.length - lowestPosition + 1)); queue.addToQueue(skippedSong, position); }
    return nextSong;
}
function showNowPlaying(queue, song = queue.songs[0]) {
    const key = queue.id;
    const previous = nowPlayingUpdates.get(key) || Promise.resolve();
    const update = previous.catch(() => {}).then(() => renderNowPlaying(queue, song));
    nowPlayingUpdates.set(key, update);
    update.finally(() => {
        if (nowPlayingUpdates.get(key) === update) nowPlayingUpdates.delete(key);
    }).catch(() => {});
    return update;
}
async function renderNowPlaying(queue, song = queue.songs[0]) {
    const key = queue.id;
    if (!song || guessGames.has(key)) return;
    const channel = playbackChannels.get(key) || queue.textChannel; if (!channel) return;
    const loopMode = loopModes.get(key) || 'off';
    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('v-now-pause').setLabel(queue.paused ? 'Resume' : 'Pause').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('v-now-skip').setLabel('Skip').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('v-now-stop').setLabel('Stop').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('v-now-loop').setLabel(`Loop: ${loopMode === 'song' ? 'song' : loopMode === 'queue' ? 'queue' : loopMode}`).setStyle(loopMode === 'off' ? ButtonStyle.Danger : ButtonStyle.Success)
    );
    const duration = Number(song.duration);
    const durationText = song.formattedDuration || (Number.isFinite(duration) && duration > 0 ? formatTime(duration) : 'unknown');
    const upcoming = queue.songs.slice(1, 4);
    const components = [
        new TextDisplayBuilder().setContent(`🎵 Now playing: **${song.name}** (${durationText})`),
        row,
        new TextDisplayBuilder().setContent(upcoming.length
            ? `Up next:\n${upcoming.map((next, index) => `${index + 1}. ${next.name}`).join('\n')}`
            : 'Up next: nothing')
    ];
    const message = nowPlayingMessages.get(key);
    if (message) {
        try {
            await message.edit({ components });
            return;
        } catch { nowPlayingMessages.delete(key); }
    }
    try {
        const sent = await channel.send({ components, flags: MessageFlags.IsComponentsV2 });
        if (guessGames.has(key)) await sent.delete().catch(() => {});
        else nowPlayingMessages.set(key, sent);
    } catch (error) { console.error(error); }
}
const missing = [];
if (!TOKEN) missing.push('DISCORD_TOKEN');
if (!GUILD_ID) missing.push('GUILD_ID');
if (missing.length) {
    console.error(`Missing required environment variable(s): ${missing.join(', ')}. Set them in your .env file.`);
    process.exit(1);
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

const distube = new DisTube(client, {
    nsfw : true,
    plugins: [
        new YouTubePlugin(),
        localFilePlugin
    ],
    ffmpeg: {
        path: ffmpegPath
    },
    emitNewSongOnly: true
});

async function stopGuessClip(game) {
    if (game.queue && distube.getQueue(game.guildId) === game.queue) {
        await game.queue.stop().catch(console.error);
    }
    game.queue = null;
}

async function endGuessGame(guildId, game) {
    if (guessGames.get(guildId) !== game) return;
    guessGames.delete(guildId);
    clearTimeout(game.clipTimer);
    clearTimeout(game.answerTimer);
    await stopGuessClip(game);
}


function startBot() {
    const commands = require('./commands/definitions').commands;
    const { registerEvents } = require('./events/register');
    const { registerInteractionHandler } = require('./commands/interaction-handler');
    const context = {
        client,
        distube,
        commands,
        TOKEN,
        GUILD_ID,
        MUSIC_FOLDER,
        UPLOAD_FOLDER,
        GUESS_SCORE_FILE,
        MAX_FILE_SIZE,
        playbackChannels,
        playlistContexts,
        loopModes,
        nowPlayingMessages,
        nowPlayingUpdates,
        guessGames,
        guessScores,
        normalizeGuessText,
        getGuessAliases,
        getGuessDisplayTitle,
        getAllAudioFiles,
        getLocalSongs: () => listLocalSongs(MUSIC_FOLDER),
        getPlaylists: () => listPlaylists(MUSIC_FOLDER),
        getPlaylistSongs: name => listPlaylistSongs(MUSIC_FOLDER, name),
        formatTime,
        shuffleSongs,
        setQueueLoop,
        clearPlaylistPlayback,
        deleteNowPlaying,
        skipQueueSong,
        showNowPlaying,
        endGuessGame,
        localFilePlugin,
        isExpiredInteraction,
        logError
    };

    registerEvents(context);
    registerInteractionHandler(client, context);
    client.login(TOKEN).catch(error => logError('Connection failed', error));
    return { client, distube };
}

module.exports = { startBot };
