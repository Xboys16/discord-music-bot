const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { randomUUID } = require('node:crypto');
const { Events } = require('discord.js');

function registerInteractionHandler(client, context) {
    const {
        distube,
        MUSIC_FOLDER,
        UPLOAD_FOLDER,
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
        getLocalSongs,
        getPlaylists,
        getPlaylistSongs,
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
    } = context;

client.on(Events.InteractionCreate, async interaction => {

    if (interaction.isButton() && interaction.customId.startsWith('v-now-')) {
        let acknowledgementFailed = false;
        const deferUpdate = async () => {
            try {
                await interaction.deferUpdate();
                console.log(`[interaction] ${interaction.customId} acknowledged in ${Date.now() - interaction.createdTimestamp} ms`);
            } catch (error) {
                acknowledgementFailed = true;
                throw error;
            }
        };
        try {
            const queue = distube.getQueue(interaction.guildId);
            if (!queue) {
                await interaction.reply({ content: 'There is no active playback!', ephemeral: true });
                return;
            }
            if (interaction.customId === 'v-now-pause') {
                await deferUpdate();
                if (queue.paused) await queue.resume(); else await queue.pause();
                await showNowPlaying(queue);
            } else if (interaction.customId === 'v-now-skip') {
                if (queue.songs.length <= 1) {
                    await interaction.reply({ content: 'There is no other song in the queue!', ephemeral: true });
                } else {
                    await deferUpdate();
                    await skipQueueSong(queue);
                    await showNowPlaying(queue);
                }
            } else if (interaction.customId === 'v-now-stop') {
                await deferUpdate();
                await queue.stop();
                deleteNowPlaying(queue.id);
                clearPlaylistPlayback(queue.id);
            } else if (interaction.customId === 'v-now-loop') {
                const currentMode = loopModes.get(queue.id) || 'off';
                let nextMode = currentMode === 'off' ? 'song' : currentMode === 'song' ? 'queue' : currentMode === 'queue' ? 'playlist' : 'off';
                if (nextMode === 'playlist' && (!playlistContexts.get(queue.id) || playlistContexts.get(queue.id).urls.length < 2)) nextMode = 'off';
                await deferUpdate();
                setQueueLoop(queue, nextMode);
                await showNowPlaying(queue);
            }
        } catch (error) {
            logError('Playback button error', error);
            if (acknowledgementFailed || isExpiredInteraction(error)) return;
            const message = { content: '❌ Could not complete that action. Please try again.', ephemeral: true };
            if (interaction.deferred || interaction.replied) await interaction.followUp(message).catch(sendError => logError('Could not report the button error', sendError));
            else await interaction.reply(message).catch(sendError => logError('Could not report the button error', sendError));
        }
        return;
    }

    // AUTOCOMPLETE
    if (interaction.isAutocomplete()) {
        try {
            const focused = interaction.options.getFocused();
            let results = [];
            if (interaction.commandName === 'v-ghiceste') {
                results = getPlaylists()
                    .filter(name => name.toLowerCase().includes(focused.toLowerCase()))
                    .slice(0, 25)
                    .map(name => ({ name, value: name }));
            } else if (['v-local', 'v-localqueue'].includes(interaction.commandName) && !guessGames.has(interaction.guildId)) {
                results = getLocalSongs()
                    .filter(song => song.toLowerCase().includes(focused.toLowerCase()))
                    .slice(0, 25)
                    .map(song => ({ name: song, value: song }));
            }
            await interaction.respond(results);
            console.log(`[interaction] autocomplete /${interaction.commandName} replied in ${Date.now() - interaction.createdTimestamp} ms`);
        } catch (error) {
            logError(`Autocomplete /${interaction.commandName}`, error);
        }
        return;
    }

    if (!interaction.isChatInputCommand()) return;
    if (!interaction.inCachedGuild()) return;

    const guildId = interaction.guildId;
    const command = interaction.commandName;

    const musicCommands = new Set(['v-play', 'v-playfile', 'v-local', 'v-localqueue', 'v-files', 'v-playlist', 'v-queue', 'v-skip', 'v-pause', 'v-resume', 'v-stop', 'v-shuffle', 'v-loop', 'v-volume', 'v-join', 'v-leave']);
    if (guessGames.has(guildId) && musicCommands.has(command)) {
        await interaction.reply({ content: 'The guessing game is running. Use /v-stopghicit to stop it.', ephemeral: true });
        return;
    }

    let deferFailed = false;
    const deferReply = async options => {
        try {
            await interaction.deferReply(options);
            console.log(`[interaction] /${command} deferred in ${Date.now() - interaction.createdTimestamp} ms`);
        } catch (error) {
            deferFailed = true;
            throw error;
        }
    };

    try {

        // v-ping
        if (command === 'v-ping') {
            await interaction.reply('Pong! The bot is running! ✅');
        }

        else if (command === 'v-ghiceste') {
            const activeQueue = distube.getQueue(guildId);
            if (activeQueue && !activeQueue.stopped) {
                await interaction.reply({ content: 'Stop playback with /v-stop and try again.', ephemeral: true });
                return;
            }
            await deferReply({ ephemeral: true });
            const previousNowPlaying = nowPlayingMessages.get(guildId);
            if (previousNowPlaying) {
                nowPlayingMessages.delete(guildId);
                await previousNowPlaying.delete().catch(() => {});
            }
            const voiceChannel = interaction.member.voice.channel;
            if (!voiceChannel) {
                await interaction.editReply('Join a voice channel before starting the game.');
                return;
            }

            const folder = interaction.options.getString('folder');
            if (folder && !getPlaylists().includes(folder)) {
                await interaction.editReply('The selected folder no longer exists in music.');
                return;
            }
            const searchFolder = folder ? path.join(MUSIC_FOLDER, folder) : MUSIC_FOLDER;
            const files = shuffleSongs(getAllAudioFiles(searchFolder));
            if (!files.length) {
                await interaction.editReply('No audio files were found in the selected folder.');
                return;
            }
            let selectedSong = null;
            let selectedFile = null;
            for (const file of files) {
                try {
                    const candidate = await localFilePlugin.resolve(pathToFileURL(file).href, { member: interaction.member });
                    if (candidate.duration >= 10) {
                        selectedSong = candidate;
                        selectedFile = file;
                        break;
                    }
                } catch (error) {
                    console.error(`Could not check the game audio file: ${error.message}`);
                }
            }
            if (!selectedSong) {
                await interaction.editReply('No audio file at least 10 seconds long was found in the music folder.');
                return;
            }

            const game = {
                guildId,
                channelId: interaction.channelId,
                aliases: getGuessAliases(selectedFile),
                answer: getGuessDisplayTitle(selectedFile),
                queue: null,
                clipTimer: null,
                answerTimer: null
            };
            guessGames.set(guildId, game);
            try {
                await distube.play(voiceChannel, selectedSong, { member: interaction.member, textChannel: interaction.channel });
                const queue = distube.getQueue(guildId);
                if (!queue || !queue.songs[0]) throw new Error('Could not start the game audio.');
                game.queue = queue;
                const duration = Number(queue.songs[0].duration) || Number(selectedSong.duration);
                const startAt = Math.random() * Math.max(0, duration - 10);
                if (startAt > 0) await queue.seek(startAt);

                game.clipTimer = setTimeout(() => { void stopGuessClip(game); }, 10_000);
                game.answerTimer = setTimeout(async () => {
                    if (guessGames.get(guildId) !== game) return;
                    await endGuessGame(guildId, game);
                    interaction.channel.send(`Time is up. The answer was **${game.answer}**.`).catch(console.error);
                }, 30_000);
                await interaction.editReply('The game has started! Type the song title in this channel. You have 30 seconds.');
            } catch (error) {
                console.error('Could not start the game audio:', error);
                await endGuessGame(guildId, game);
                await interaction.editReply('Could not start the audio clip. Check the file and FFmpeg.');
            }
        }

        else if (command === 'v-clasament') {
            const ranking = Object.entries(guessScores).sort((a, b) => b[1] - a[1]);
            if (!ranking.length) {
                await interaction.reply('The leaderboard is empty.');
                return;
            }
            await interaction.reply('**Song Guessing Leaderboard**\n' + ranking.map(([userId, points], index) => `${index + 1}. <@${userId}> - ${points} points`).join('\n'));
        }

        else if (command === 'v-stopghicit') {
            const game = guessGames.get(guildId);
            if (!game) {
                await interaction.reply('No game is running right now.');
                return;
            }
            await deferReply();
            await endGuessGame(guildId, game);
            await interaction.editReply('The game has been stopped.');
        }

        else if (command === 'v-playlists') {
            const playlists = getPlaylists();
            await interaction.reply(playlists.length ? `**Local playlists:**\n${playlists.map(name => `• ${name}`).join('\n')}` : 'There are no playlists in the music folder.');
        }
        else if (command === 'v-playlist') {
            const voiceChannel = interaction.member.voice.channel;
            if (!voiceChannel) {
                await interaction.reply({ content: 'Join a voice channel first!', ephemeral: true });
                return;
            }
            await deferReply({ ephemeral: true });
            const name = interaction.options.getString('nume', true);
            const playlists = getPlaylists();
            if (!playlists.includes(name)) {
                await interaction.editReply('That playlist does not exist. Use /v-playlists to see the list.');
                return;
            }
            const files = getPlaylistSongs(name);
            if (!files.length) {
                await interaction.editReply('The playlist contains no supported audio files.');
                return;
            }
            const urls = files.map(file => pathToFileURL(file).href);
            playlistContexts.set(guildId, { urls, lastPlayed: null });
            const shuffled = shuffleSongs(urls);
            playbackChannels.set(guildId, interaction.channel);
            const songs = await Promise.all(shuffled.map(url => distube.handler.resolve(url, { member: interaction.member })));
            const existingQueue = distube.getQueue(guildId);
            const queue = existingQueue || await distube.queues.create(voiceChannel, interaction.channel);
            queue.addToQueue(songs);
            if (existingQueue) await showNowPlaying(queue);
            else await queue.play();
            await interaction.editReply(`Added ${files.length} songs from ${name}`);
        }
        else if (command === 'v-shuffle') {
            const queue = distube.getQueue(guildId);
            if (!queue) { await interaction.reply('The queue is empty!'); return; }
            await deferReply();
            await queue.shuffle();
            await showNowPlaying(queue);
            await interaction.editReply('Shuffled the remaining queue.');
        }
        else if (command === 'v-loop') {
            const queue = distube.getQueue(guildId);
            if (!queue) { await interaction.reply('There is no active playback!'); return; }
            await deferReply();
            const mode = interaction.options.getString('mod', true);
            if (!setQueueLoop(queue, mode)) {
                await interaction.editReply('Playlist repeat requires a playlist with at least two songs.');
                return;
            }
            await showNowPlaying(queue);
            await interaction.editReply(`Repeat mode set to **${mode === 'song' ? 'current song' : mode === 'queue' ? 'entire queue' : mode === 'playlist' ? 'playlist' : 'off'}**.`);
        }
        // PLAY FROM YOUTUBE
        else if (command === 'v-play') {
            const voiceChannel = interaction.member.voice.channel;

            if (!voiceChannel) {
                await interaction.reply({
                    content: 'You need to join a voice channel first!',
                    ephemeral: true
                });
                return;
            }

            const query = interaction.options.getString('melodie', true);

            playbackChannels.set(guildId, interaction.channel);
            if (!distube.getQueue(guildId)) clearPlaylistPlayback(guildId);
            await deferReply();

            await distube.play(voiceChannel, query, {
                member: interaction.member,
                textChannel: interaction.channel
            });

            await interaction.editReply(`🔎 Searching for: **${query}**`);
        }

        // PLAY DISCORD MP3
        else if (command === 'v-playfile') {
            const voiceChannel = interaction.member.voice.channel;

            if (!voiceChannel) {
                await interaction.reply({
                    content: 'You need to join a voice channel first!',
                    ephemeral: true
                });
                return;
            }

            const attachment = interaction.options.getAttachment('fisier', true);

            if (!attachment.name.toLowerCase().endsWith('.mp3')) {
                await interaction.reply({
                    content: '❌ Please upload an MP3 file.',
                    ephemeral: true
                });
                return;
            }

            if (attachment.size > MAX_FILE_SIZE) {
                await interaction.reply({
                    content: '❌ The file exceeds the 25 MB limit.',
                    ephemeral: true
                });
                return;
            }

            const fileUrl = new URL(attachment.url);

            if (
                fileUrl.protocol !== 'https:' ||
                !['cdn.discordapp.com', 'media.discordapp.net']
                    .includes(fileUrl.hostname)
            ) {
                await interaction.reply({
                    content: '❌ The file URL is invalid.',
                    ephemeral: true
                });
                return;
            }

            await deferReply();

            const response = await fetch(attachment.url);

            if (!response.ok) {
                throw new Error('Could not download the file from Discord.');
            }

            const buffer = Buffer.from(await response.arrayBuffer());

            if (buffer.length > MAX_FILE_SIZE) {
                throw new Error('The file exceeds the 25 MB limit.');
            }

            const safeName = `${randomUUID()}.mp3`;
            const tempFile = path.join(UPLOAD_FOLDER, safeName);

            await fs.promises.mkdir(UPLOAD_FOLDER, { recursive: true });
            await fs.promises.writeFile(tempFile, buffer);

            playbackChannels.set(guildId, interaction.channel);
            if (!distube.getQueue(guildId)) clearPlaylistPlayback(guildId);
            await distube.play(
                voiceChannel,
                pathToFileURL(tempFile).href,
                {
                    member: interaction.member,
                    textChannel: interaction.channel
                }
            );

            await interaction.editReply(
                `🎵 Added **${attachment.name}** to the queue!`
            );
        }

        // JOIN
        else if (command === 'v-join') {
            const voiceChannel = interaction.member.voice.channel;

            if (!voiceChannel) {
                await interaction.reply({
                    content: 'Join a voice channel first!',
                    ephemeral: true
                });
                return;
            }

            await deferReply();
            await distube.voices.join(voiceChannel);

            await interaction.editReply(
                `✅ Joined **${voiceChannel.name}**!`
            );
        }

        // LEAVE
        else if (command === 'v-leave') {
            const voice = distube.voices.get(guildId);

            if (!voice) {
                await interaction.reply('I am not in a voice channel!');
                return;
            }

            const queue = distube.getQueue(guildId);
            await deferReply();

            if (queue) {
                await queue.stop();
                deleteNowPlaying(guildId);
            }
            clearPlaylistPlayback(guildId);

            voice.leave();
            deleteNowPlaying(guildId);

            await interaction.editReply('👋 Left the voice channel!');
        }

        // SKIP
        else if (command === 'v-skip') {
            const queue = distube.getQueue(guildId);

            if (!queue) {
                await interaction.reply('There is no song playing!');
                return;
            }

            if (queue.songs.length <= 1) {
                await interaction.reply('There is no other song in the queue!');
                return;
            }

            await deferReply();
            playbackChannels.set(guildId, interaction.channel);
            const nextSong = await skipQueueSong(queue);

            await interaction.editReply(`⏭️ Up next: **${nextSong.name}**`);
        }

        // PAUSE
        else if (command === 'v-pause') {
            const queue = distube.getQueue(guildId);

            if (!queue) {
                await interaction.reply('There is no active playback!');
                return;
            }

            if (queue.paused) {
                await interaction.reply('Playback is already paused!');
                return;
            }

            await deferReply();
            await queue.pause();
            await interaction.editReply('⏸️ Playback paused!');
        }

        // RESUME
        else if (command === 'v-resume') {
            const queue = distube.getQueue(guildId);

            if (!queue) {
                await interaction.reply('There is no active playback!');
                return;
            }

            if (!queue.paused) {
                await interaction.reply('Playback is already running!');
                return;
            }

            await deferReply();
            await queue.resume();
            await interaction.editReply('▶️ Playback resumed!');
        }

        // STOP
        else if (command === 'v-stop') {
            const queue = distube.getQueue(guildId);

            if (!queue) {
                await interaction.reply('The queue is already empty!');
                return;
            }

            await deferReply();
            await queue.stop();
            deleteNowPlaying(guildId);
            clearPlaylistPlayback(guildId);
            await interaction.editReply('⏹️ Playback stopped and queue cleared!');
        }

        // QUEUE
        else if (command === 'v-queue') {
            const queue = distube.getQueue(guildId);

            if (!queue) {
                await interaction.reply('The queue is empty!');
                return;
            }

            const songs = queue.songs;
            const current = songs[0];

            let response = '🎵 **SONG QUEUE**\n\n';

            if (current) {
                response +=
                    `▶️ **Now playing:** ${current.name}\n` +
                    `⏱️ ${current.formattedDuration}\n\n`;
            }

            if (songs.length > 1) {
                response += '**Up next:**\n';

                songs.slice(1, 10).forEach((song, index) => {
                    response +=
                        `${index + 1}. ${song.name} (${song.formattedDuration})\n`;
                });

                if (songs.length > 10) {
                    response += `\n...and ${songs.length - 10} more songs.`;
                }
            } else {
                response += 'There are no more songs queued.';
            }

            await interaction.reply(response);
        }        // VOLUME
        else if (command === 'v-volume') {
            const queue = distube.getQueue(guildId);

            if (!queue) {
                await interaction.reply('There is no active playback!');
                return;
            }

            const volume = interaction.options.getInteger('nivel', true);

            await deferReply();
            await queue.setVolume(volume);

            await interaction.editReply(
                `🔊 Volume set to **${volume}%**!`
            );
        }

        // FILES
        else if (command === 'v-files') {
            const songs = getLocalSongs();

            if (songs.length === 0) {
                await interaction.reply({
                    content: 'There are no MP3 files in the music folder!',
                    ephemeral: true
                });
                return;
            }

            await interaction.reply({
                content: '**🎵 Available songs:**\n' +
                    songs.map((song, i) => `${i + 1}. ${song}`).join('\n'),
                ephemeral: true
            });
        }

        // LOCAL / LOCALQUEUE
        else if (command === 'v-local' || command === 'v-localqueue') {
            const voiceChannel = interaction.member.voice.channel;

            if (!voiceChannel) {
                await interaction.reply({
                    content: 'Join a voice channel first!',
                    ephemeral: true
                });
                return;
            }

            await deferReply({ ephemeral: true });
            const requestedFilename = interaction.options.getString('melodie', true);
            const songs = getLocalSongs();
            const filename = songs.find(song => song.toLowerCase() === requestedFilename.toLowerCase());

            if (!filename) {
                await interaction.editReply('The file does not exist in the music folder!');
                return;
            }

            const filePath = path.resolve(MUSIC_FOLDER, filename);

            playbackChannels.set(guildId, interaction.channel);
            if (!distube.getQueue(guildId)) clearPlaylistPlayback(guildId);

            await distube.play(
                voiceChannel,
                pathToFileURL(filePath).href,
                {
                    member: interaction.member,
                    textChannel: interaction.channel
                }
            );

            await interaction.editReply(
                `🎵 Added **${filename}** to the queue!`
            );
        }

    } catch (error) {
        logError(`Error in /${command}`, error);

        if (deferFailed || isExpiredInteraction(error)) return;

        const message = command === 'v-playfile'
            ? '❌ Could not play the file. Please try again.'
            : '❌ Could not complete the command. Please try again.';

        if (interaction.deferred || interaction.replied) {
            await interaction.editReply(message).catch(sendError => logError(`Could not reply to /${command}`, sendError));
        } else {
            await interaction.reply({
                content: message,
                ephemeral: true
            }).catch(sendError => logError(`Could not reply to /${command}`, sendError));
        }
    }
});
}

module.exports = { registerInteractionHandler };
