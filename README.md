# Discord Music Bot

Bot Discord scris în Node.js pentru redarea muzicii din căutări și linkuri YouTube, fișiere încărcate în Discord și fișiere audio locale. Include playlisturi, controale pentru coadă și un joc de ghicit melodii.

## Funcționalități

- Redare din căutare sau link YouTube prin `/v-play`.
- Redare MP3 încărcat în Discord (maximum 25 MB) prin `/v-playfile`.
- Redare fișiere audio și playlisturi locale.
- Coada de redare, volum, shuffle și repetare melodie/coadă/playlist.
- Conectare și deconectare din canalul vocal; deconectare automată după un minut fără utilizatori în canal.
- Joc de ghicit melodii și clasament local.
- Mesaj cu melodia curentă și butoane de control.

## Cerințe

- Node.js conform versiunii acceptate în `package.json` și npm (în prezent Node.js `^22.22.2`, `^24.15.0` sau `>=26.0.0`).
- FFmpeg instalat și disponibil în `PATH` sau configurat cu `FFMPEG_PATH`.
- Aplicație și bot create în Discord Developer Portal.
- Un server Discord în care botul are permisiuni de mesaje și acces la canalul vocal.

## 1. Creează botul în Discord Developer Portal

1. Deschide [Discord Developer Portal](https://discord.com/developers/applications) și autentifică-te.
2. Apasă **New Application**, alege un nume și acceptă termenii.
3. În pagina aplicației, deschide **Bot** și apasă **Add Bot** (dacă botul nu a fost deja creat).
4. În **Bot**, la **Token**, apasă **Reset Token**/**View Token**, apoi copiază tokenul. Tokenul este parola botului: nu-l publica, nu-l trimite nimănui și nu-l salva în Git. Dacă s-a scurs, regenerează-l imediat.
5. Tot în **Bot** → **Privileged Gateway Intents**, activează **Message Content Intent** și salvează. Este necesar pentru jocul de ghicit. Celelalte intent-uri privilegiate nu sunt necesare.

## 2. Invită botul pe server

1. În Discord, activează **User Settings** → **Advanced** → **Developer Mode**.
2. Click dreapta pe serverul țintă → **Copy Server ID**. Acesta va fi valoarea `GUILD_ID`.
3. În Developer Portal, mergi la **OAuth2** → **URL Generator**.
4. La **Scopes**, bifează `bot` și `applications.commands`.
5. La **Bot Permissions**, selectează cel puțin:
   - **View Channels**
   - **Send Messages**
   - **Read Message History**
   - **Connect** și **Speak**
6. Copiază URL-ul generat, deschide-l în browser, alege serverul și autorizează botul. Trebuie să ai dreptul **Manage Server** pe serverul respectiv.

> Discord poate afișa alte denumiri pentru permisiuni în funcție de limbă. Pentru comenzile slash, scope-ul `applications.commands` este obligatoriu.

## 3. Instalează Node.js și FFmpeg

### Windows

Instalează Node.js LTS compatibil din [nodejs.org](https://nodejs.org/en/download). Instalează FFmpeg și adaugă folderul care conține `ffmpeg.exe` în variabila de sistem `PATH`. Închide și redeschide PowerShell, apoi verifică:

```powershell
node --version
npm --version
ffmpeg -version
```

Dacă nu vrei să adaugi FFmpeg în `PATH`, vei seta calea completă către `ffmpeg.exe` în `.env`.

### Fedora Linux

Instalează Node.js compatibil cu `package.json` și FFmpeg din sursele de pachete configurate pe sistem. Apoi verifică:

```bash
node --version
npm --version
ffmpeg -version
```

Pe alte distribuții Linux sau macOS, instalează aceleași dependențe prin managerul de pachete disponibil pe sistem.

## 4. Descarcă și configurează proiectul

Clonează repository-ul și intră în folderul proiectului:

```bash
git clone https://github.com/Xboys16/discord-music-bot.git
cd discord-music-bot
```

Creează `.env` din șablon și introdu valorile tale. **Nu publica și nu trimite fișierul `.env`.**

Windows PowerShell:

```powershell
Copy-Item .env.example .env
notepad .env
```

Linux/macOS:

```bash
cp .env.example .env
nano .env
```

Completează:

```dotenv
DISCORD_TOKEN=tokenul_copiat_din_Developer_Portal
GUILD_ID=id_ul_serverului_discord
FFMPEG_PATH=ffmpeg
```

`FFMPEG_PATH=ffmpeg` folosește executabilul din `PATH`. Dacă FFmpeg nu este în `PATH`, înlocuiește cu calea completă, de exemplu `C:\\ffmpeg\\bin\\ffmpeg.exe` în Windows. `FFMPEG_PATH` este opțional; `DISCORD_TOKEN` și `GUILD_ID` sunt obligatorii.

Instalează dependențele și pornește botul:

```bash
npm ci
npm start
```

La pornire, botul se autentifică și înregistrează comenzile slash pe serverul indicat de `GUILD_ID`. Lasă terminalul deschis cât timp vrei ca botul să fie online. Pentru a-l opri, folosește `Ctrl+C`.

## Comenzi

| Comandă | Descriere |
| --- | --- |
| `/v-ping` | Verifică dacă botul răspunde. |
| `/v-play melodie` | Redă o căutare sau un link YouTube. |
| `/v-playfile fisier` | Redă un MP3 încărcat în Discord (max. 25 MB). |
| `/v-skip` | Sare la următoarea melodie. |
| `/v-pause` / `/v-resume` | Pune pauză sau reia redarea. |
| `/v-stop` | Oprește redarea și golește coada. |
| `/v-queue` | Afișează coada curentă. |
| `/v-volume nivel` | Setează volumul între 1 și 100. |
| `/v-join` / `/v-leave` | Conectează sau deconectează botul din canalul vocal. |
| `/v-files` | Listează MP3-urile din `music/`. |
| `/v-local melodie` | Redă un MP3 local. |
| `/v-localqueue melodie` | Adaugă un MP3 local în coadă. |
| `/v-playlists` | Listează playlisturile locale. |
| `/v-playlist nume` | Redă un playlist local. |
| `/v-shuffle` | Amestecă melodiile rămase în coadă. |
| `/v-loop mod` | Alege repetarea: dezactivată, melodia curentă, coada sau playlistul. |
| `/v-ghiceste folder` | Pornește jocul de ghicit; folderul este opțional. |
| `/v-clasament` | Afișează clasamentul jocului. |
| `/v-stopghicit` | Oprește jocul de ghicit. |

## Muzică locală și playlisturi

Botul creează folderul `music/` la prima pornire. Pune MP3-urile direct în acest folder pentru `/v-files`, `/v-local` și `/v-localqueue`. Creează subfoldere pentru playlisturi. Playlisturile acceptă MP3, WAV, FLAC, M4A, OGG și Opus. Fișierele tale audio nu sunt incluse în repository.

## Depanare

- **Lipsește `DISCORD_TOKEN` sau `GUILD_ID`:** verifică valorile din `.env` și repornește botul.
- **Token invalid sau login eșuat:** regenerează tokenul din Developer Portal dacă a fost resetat; actualizează `.env` și nu-l publica.
- **Comenzile slash nu apar:** verifică `GUILD_ID`, scope-ul `applications.commands` la invitație și mesajele din terminal. Repornește botul pentru reînregistrare.
- **Botul nu se conectează sau nu vorbește:** verifică permisiunile **Connect** și **Speak** în canalul vocal și asigură-te că botul și utilizatorul sunt în același server.
- **FFmpeg nu pornește:** rulează `ffmpeg -version`; adaugă FFmpeg în `PATH` sau setează `FFMPEG_PATH` la executabil.
- **Jocul nu detectează răspunsurile:** activează **Message Content Intent** în Developer Portal și repornește botul.
- **Fișierul local nu apare:** verifică extensia și folderul `music/` sau subfolderul playlistului.
- **Redarea YouTube eșuează:** consultă eroarea afișată în terminal; accesul și comportamentul surselor externe se pot schimba.

## Dezvoltare

```bash
npm ci
npm test
```
