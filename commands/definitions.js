const { SlashCommandBuilder } = require('discord.js');

const commands = [
    new SlashCommandBuilder()
        .setName('v-ping')
        .setDescription('Check whether the bot is running'),

    new SlashCommandBuilder()
        .setName('v-play')
        .setDescription('Play music from YouTube')
        .addStringOption(option =>
            option.setName('melodie')
                .setDescription('Song name or YouTube link')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('v-playfile')
        .setDescription('Play an MP3 uploaded to Discord')
        .addAttachmentOption(option =>
            option.setName('fisier')
                .setDescription('MP3 file')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('v-skip')
        .setDescription('Skip to the next song'),

    new SlashCommandBuilder()
        .setName('v-pause')
        .setDescription('Pause playback'),

    new SlashCommandBuilder()
        .setName('v-resume')
        .setDescription('Resume playback'),

    new SlashCommandBuilder()
        .setName('v-stop')
        .setDescription('Stop playback and clear the queue'),

    new SlashCommandBuilder()
        .setName('v-queue')
        .setDescription('Show the song queue'),

    new SlashCommandBuilder()
        .setName('v-volume')
        .setDescription('Change playback volume')
        .addIntegerOption(option =>
            option.setName('nivel')
                .setDescription('Volume from 1 to 100')
                .setMinValue(1)
                .setMaxValue(100)
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('v-join')
        .setDescription('Join your voice channel'),

    new SlashCommandBuilder()
        .setName('v-leave')
        .setDescription('Leave the voice channel'),

    new SlashCommandBuilder()
        .setName('v-files')
        .setDescription('Show local MP3 files'),

    new SlashCommandBuilder()
        .setName('v-local')
        .setDescription('Play a local MP3 file')
        .addStringOption(option =>
            option.setName('melodie')
                .setDescription('MP3 file name')
                .setRequired(true)
                .setAutocomplete(true)
        ),

    new SlashCommandBuilder()
        .setName('v-localqueue')
        .setDescription('Add a local MP3 to the queue')
        .addStringOption(option =>
            option.setName('melodie')
                .setDescription('MP3 file name')
                .setRequired(true)
                .setAutocomplete(true)
        ),

    new SlashCommandBuilder().setName('v-playlists').setDescription('Show local playlists'),
    new SlashCommandBuilder().setName('v-playlist').setDescription('Play a local playlist')
        .addStringOption(option => option.setName('nume').setDescription('Playlist name').setRequired(true)),
    new SlashCommandBuilder().setName('v-shuffle').setDescription('Shuffle the remaining songs in the queue'),
    new SlashCommandBuilder().setName('v-loop').setDescription('Set the repeat mode')
        .addStringOption(option => option.setName('mod').setDescription('Repeat mode').setRequired(true)
            .addChoices({ name: 'off', value: 'off' }, { name: 'current song', value: 'song' }, { name: 'entire queue', value: 'queue' }, { name: 'playlist', value: 'playlist' })),
    new SlashCommandBuilder().setName('v-ghiceste').setDescription('Start the song guessing game')
        .addStringOption(option => option.setName('folder').setDescription('Folder to choose songs from (optional)').setRequired(false).setAutocomplete(true)),
    new SlashCommandBuilder().setName('v-clasament').setDescription('Show the song guessing game leaderboard'),
    new SlashCommandBuilder().setName('v-stopghicit').setDescription('Stop the song guessing game'),
];

module.exports = { commands };
