const fs = require('node:fs');
const { Events } = require('discord.js');

function registerEvents(context) {
    const {
        client,
        distube,
        commands,
        GUILD_ID,
        GUESS_SCORE_FILE,
        guessScores,
        guessGames,
        normalizeGuessText,
        getGuessAliases,
        getGuessDisplayTitle,
        endGuessGame,
        playbackChannels,
        playlistContexts,
        loopModes,
        shuffleSongs,
        setQueueLoop,
        clearPlaylistPlayback,
        showNowPlaying,
        logError
    } = context;

client.on(Events.MessageCreate, async message => {
    if (!message.inGuild()) return;
    const game = guessGames.get(message.guildId);
    if (game) {
        console.log(`[guess-game] received channel=${message.channelId}, game channel=${game.channelId}, author=${message.author.username}, text=${JSON.stringify(message.content)}`);
    }
    if (!game || message.channelId !== game.channelId || message.author.bot || !message.content.trim()) return;

    if (!game.aliases.has(normalizeGuessText(message.content))) {
        await message.react('\u274C').catch(error => console.error('Could not react to the answer:', error));
        return;
    }

    guessScores[message.author.id] = (guessScores[message.author.id] || 0) + 1;
    try {
        await fs.promises.writeFile(GUESS_SCORE_FILE, JSON.stringify(guessScores, null, 2), 'utf8');
    } catch (error) {
        console.error('Could not save the score:', error);
    }
    await endGuessGame(message.guildId, game);
    const playerName = message.member?.displayName || message.author.username;
    await message.reply(`\u2705 Correct, ${playerName}! The answer was ${game.answer}. +1 point`);
});

const autoLeaveTimers = new Map();
client.on(Events.VoiceStateUpdate, (oldState, newState) => {
    const channel = newState.channel || oldState.channel;
    if (!channel || !distube.voices.get(channel.guild.id)) return;
    const guildId = channel.guild.id;
    const humansPresent = channel.members.some(member => !member.user.bot);
    if (humansPresent) {
        const timer = autoLeaveTimers.get(guildId);
        if (timer) clearTimeout(timer);
        autoLeaveTimers.delete(guildId);
        return;
    }
    if (autoLeaveTimers.has(guildId)) return;
    const timer = setTimeout(async () => {
        autoLeaveTimers.delete(guildId);
        const voice = distube.voices.get(guildId);
        const currentChannel = voice?.channel;
        if (currentChannel && !currentChannel.members.some(member => !member.user.bot)) {
            const queue = distube.getQueue(guildId);
            if (queue) await queue.stop().catch(console.error);
            clearPlaylistPlayback(guildId);
            voice.leave();
        }
    }, 60_000);
    autoLeaveTimers.set(guildId, timer);
});

client.once(Events.ClientReady, async readyClient => {
    console.log(`Bot online: ${readyClient.user.tag}`);

    try {
        const guild = await readyClient.guilds.fetch(GUILD_ID);

        const registered = await guild.commands.set(
            commands.map(command => command.toJSON())
        );

        console.log(`Registered commands: ${registered.size}`);
    } catch (error) {
        console.error('Could not register commands:', error);
    }
});

distube.on('playSong', (queue, song) => {
    console.log(`Playing: ${song.name}`);
    const playlist = playlistContexts.get(queue.id);
    if (playlist?.urls.includes(song.url)) playlist.lastPlayed = song.url;
    if (guessGames.has(queue.id)) return;
    showNowPlaying(queue, song);
});

distube.on('addSong', (queue, song) => {
    console.log(`Added to queue: ${song.name}`);
    if (guessGames.has(queue.id)) return;
    showNowPlaying(queue);
});

distube.on('finish', queue => showNowPlaying(queue, null));

distube.on('finishSong', (queue, song) => {
    if (loopModes.get(queue.id) !== 'playlist' || queue.songs.length !== 1) return;
    const playlist = playlistContexts.get(queue.id);
    if (!playlist) return;
    const shuffled = shuffleSongs(playlist.urls, song?.url || playlist.lastPlayed);
    setTimeout(async () => {
        if (loopModes.get(queue.id) !== 'playlist') return;
        const voiceChannel = queue.voiceChannel;
        if (!voiceChannel) return;
        const textChannel = playbackChannels.get(queue.id) || queue.textChannel;
        try {
            for (const url of shuffled) {
                await distube.play(voiceChannel, url, { textChannel });
            }
        } catch (error) {
            console.error('Could not resume the playlist:', error);
        }
    }, 100);
});

distube.on('addList', (queue, playlist) => {
    console.log(`Added playlist: ${playlist.name}`);
});

distube.on('error', (error, queue, song) => {
    console.error('DisTube error:', {
        guildId: queue?.id,
        song: song?.name,
        error: error?.stack || error
    });

    const guildId = queue?.id;
    if (!guildId || guessGames.has(guildId)) return;
    const channel = playbackChannels.get(guildId) || queue.textChannel;
    if (channel?.send) {
        channel.send(`❌ DisTube could not play the song${song?.name ? ` „${song.name}”` : ''}. Check the bot log for the exact cause.`)
            .catch(sendError => console.error('Could not report the DisTube error to Discord:', sendError));
    }
});

distube.on('ffmpegDebug', message => {
    console.error('[FFmpeg]', message);
});

distube.on('debug', message => {
    console.log('[DisTube]', message);
});

client.on(Events.Error, error => {
    logError('Discord client error', error);
});

client.on(Events.ShardError, (error, shardId) => {
    logError(`Discord shard ${shardId} error`, error);
});
}

module.exports = { registerEvents };
