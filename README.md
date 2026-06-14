# 🎵 Spotify Clone — Full Stack

A full-stack Spotify clone built with **Node.js + Express** backend and a vanilla HTML/CSS/JS frontend.  
No frameworks. No build step. Just run it.

---

## Tech Stack

| Layer    | Tech |
|----------|------|
| Backend  | Node.js + Express |
| Database | SQLite (via sql.js — zero native deps) |
| Frontend | Vanilla HTML + CSS + JavaScript |
| File upload | Multer |

---

## Project Structure

```
spotify-clone/
├── server/
│   ├── index.js          ← Express entry point
│   ├── db.js             ← SQLite database layer
│   ├── seed.js           ← Seed script (run once)
│   └── routes/
│       └── api.js        ← All REST API endpoints
├── client/
│   └── index.html        ← Full frontend SPA
├── public/
│   ├── audio/            ← MP3 files served statically
│   └── covers/           ← Cover art served statically
├── data/
│   └── spotify.db        ← SQLite database (auto-created)
└── package.json
```

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Seed the database (run once)
node server/seed.js

# 3. Start the server
npm start

# 4. Open in browser
open http://localhost:3000
```

For development with auto-restart:
```bash
npm run dev
```

---

## REST API Reference

### Songs
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/songs` | All songs |
| GET | `/api/songs/top?limit=10` | Top songs by play count |
| GET | `/api/songs/search?q=leja` | Search by title / artist / album |
| GET | `/api/songs/genre/:genre` | Filter by genre |
| GET | `/api/songs/:id` | Single song |
| POST | `/api/songs/:id/play` | Increment play count |
| POST | `/api/songs/upload` | Upload song (multipart/form-data) |
| DELETE | `/api/songs/:id` | Delete song |

### Playlists
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/playlists` | All playlists |
| GET | `/api/playlists/:id` | Playlist with songs |
| POST | `/api/playlists` | Create playlist `{ name, description }` |
| POST | `/api/playlists/:id/songs` | Add song `{ songId }` |
| DELETE | `/api/playlists/:id/songs/:songId` | Remove song from playlist |
| DELETE | `/api/playlists/:id` | Delete playlist |

### Liked Songs
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/liked` | All liked songs |
| GET | `/api/liked/:songId/status` | Is song liked? |
| POST | `/api/liked/:songId` | Like a song |
| DELETE | `/api/liked/:songId` | Unlike a song |

---

## Adding Your Own Songs

### Via the UI
1. Click **Upload Song** in the sidebar
2. Fill in title, artist, album, genre
3. Attach your MP3 and a cover image
4. Hit Upload

### Manually (adding MP3s)
1. Drop your `.mp3` in `public/audio/`
2. Drop the cover image in `public/covers/`
3. Add an entry in `server/seed.js` and re-run `node server/seed.js`

---

## Features

- 🎵 **Real audio playback** — plays your actual MP3 files
- 🔍 **Live search** — queries backend as you type
- 💚 **Like / Unlike songs** — persisted in database
- 📋 **Playlists** — create, view, manage via UI & API
- 🎲 **Shuffle & Repeat** — full queue management
- 📊 **Play counts** — auto-incremented on every play
- 🎚️ **Volume control** with mute toggle
- ⬆️ **Upload songs** — audio + cover image via the UI
- 🎨 **Genre filtering** — filter the home view by genre
- 📱 **Responsive** — works on mobile (sidebar hides below 680px)
