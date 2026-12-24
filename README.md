# Discord Music Bot

A Node.js Discord bot that plays YouTube searches and links, uploaded MP3 files, and audio files stored locally. It also provides playlist playback, queue controls, and a song guessing game.

## Features

- Play music from a YouTube search or URL.
- Play an MP3 attachment uploaded to Discord (up to 25 MB).
- Play MP3 files and playlists from the local `music/` directory.
- Show and control the queue, adjust volume, shuffle, and repeat a song, queue, or playlist.
- Join and leave voice channels; leave automatically after the voice channel has been empty for one minute.
- Play a local audio clip for the song guessing game and keep a local score table in `guess-scores.json`.
- Show the current song and upcoming songs with playback buttons.

## Commands

| Command | Description |
| --- | --- |
| `/v-ping` | Check whether the bot is running. |
| `/v-play melodie` | Play music from a YouTube search or link. |
| `/v-playfile fisier` | Play an MP3 uploaded to Discord. |
| `/v-skip` | Skip to the next song. |
| `/v-pause` | Pause playback. |
| `/v-resume` | Resume playback. |
| `/v-stop` | Stop playback and clear the queue. |
| `/v-queue` | Show the current queue. |
| `/v-volume nivel` | Set volume from 1 to 100. |
| `/v-join` | Join your voice channel. |
| `/v-leave` | Leave the voice channel. |
| `/v-files` | List local MP3 files. |
| `/v-local melodie` | Play a local MP3 file. |
| `/v-localqueue melodie` | Add a local MP3 file to the queue. |
| `/v-playlists` | List local playlists. |
| `/v-playlist nume` | Play a local playlist. |
| `/v-shuffle` | Shuffle the songs remaining in the queue. |
| `/v-loop mod` | Set repeat mode: off, current song, entire queue, or playlist. |
| `/v-ghiceste folder` | Start the song guessing game, optionally selecting a local playlist folder. |
| `/v-clasament` | Show the song guessing game leaderboard. |
| `/v-stopghicit` | Stop the song guessing game. |

## Requirements

- Node.js version supported by `package.json` and npm.
- FFmpeg available as `ffmpeg` on `PATH`, or configured with `FFMPEG_PATH`.
- A Discord application and bot token.
- A Discord server where the bot can connect to and speak in voice channels. The bot also needs permission to send messages and use application commands.

## Create and configure the Discord bot

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications) and add a bot user.
2. Copy the bot token and put it in `DISCORD_TOKEN` in `.env`. Keep this token private.
3. Enable the **Message Content Intent** in the bot settings. The bot uses message content for the song guessing game.
4. Copy the ID of the server where you want the slash commands registered. Enable Developer Mode in Discord, then use **Copy Server ID**. Put it in `GUILD_ID` in `.env`.
5. Use the OAuth2 URL Generator to invite the bot with the `bot` and `applications.commands` scopes. Grant permissions to view and send messages and to connect to and speak in voice channels.

The bot registers its slash commands in the configured server when it starts.

## Install and run

Clone or download the repository, then create `.env` from `.env.example` and fill in the required values.

### Windows

Install Node.js from [nodejs.org](https://nodejs.org/en/download) and install FFmpeg. Make sure `ffmpeg.exe` is on `PATH`, or set `FFMPEG_PATH` to its full path in `.env`. In PowerShell, from the project directory:

```powershell
Copy-Item .env.example .env
npm ci
npm start
```

Edit `.env` before starting the bot. If `.env` already exists, do not overwrite it with the copy command; add or update the needed variables instead.

### Fedora Linux

Install Node.js and FFmpeg from your configured Fedora package sources. Then, from the project directory:

```bash
cp .env.example .env
npm ci
npm start
```

Edit `.env` before starting the bot. If `.env` already exists, do not overwrite it with the copy command; add or update the needed variables instead.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DISCORD_TOKEN` | Yes | Authenticates the bot with Discord. |
| `GUILD_ID` | Yes | Server where slash commands are registered. |
| `FFMPEG_PATH` | No | FFmpeg executable path; defaults to `ffmpeg`. |

Keep `.env` private. The repository ignores it; `.env.example` contains blank placeholders only.

## Local music

The bot creates `music/` when it starts. Put MP3 files directly in that folder for `/v-files`, `/v-local`, and `/v-localqueue`. Create subfolders inside `music/` for playlists; the playlist commands support MP3, WAV, FLAC, M4A, OGG, and Opus files. Music files are not included in the repository.

## Troubleshooting

- **Missing environment variable message:** set both `DISCORD_TOKEN` and `GUILD_ID` in `.env`.
- **FFmpeg could not start:** confirm `ffmpeg -version` works, or set `FFMPEG_PATH` to the executable.
- **The bot cannot join or play in voice:** check the bot's Connect and Speak permissions in that channel.
- **The guessing game does not receive guesses:** enable Message Content Intent in the Developer Portal and restart the bot.
- **A local song or playlist is not listed:** check the spelling, supported file extension, and whether the file is in the expected `music/` folder or playlist subfolder.
- **YouTube playback fails:** inspect the bot's terminal output for the DisTube or FFmpeg error.

## Development

```bash
npm ci
npm test
```
