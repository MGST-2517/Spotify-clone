/**
 * routes/api.js  —  Songs, Playlists, Liked, History, Streaming
 * All routes except /stream require a valid JWT (requireAuth).
 */

const express  = require('express');
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();
function ok(res, data)          { res.json({ success: true, data }); }
function err(res, msg, s = 400) { res.status(s).json({ success: false, error: msg }); }

// ── Multer ────────────────────────────────────────────────────────────────────
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(__dirname, `../../public/${file.fieldname === 'audio' ? 'audio' : 'covers'}`);
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => cb(null, `${uuidv4()}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
});

// ── Audio Streaming (no auth needed — src= in <audio>) ────────────────────────
router.get('/stream/:songId', (req, res) => {
  const song = db.getSongById(req.params.songId);
  if (!song || !song.audio_url) return res.status(404).send('Not found');

  const filePath = path.join(__dirname, '../../public', song.audio_url);
  if (!fs.existsSync(filePath)) return res.status(404).send('File not found');

  const stat  = fs.statSync(filePath);
  const total = stat.size;
  const range = req.headers.range;

  if (range) {
    // Byte-range streaming — proper seeking
    const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
    const start = parseInt(startStr, 10);
    const end   = endStr ? parseInt(endStr, 10) : total - 1;
    const chunkSize = end - start + 1;

    res.writeHead(206, {
      'Content-Range':  `bytes ${start}-${end}/${total}`,
      'Accept-Ranges':  'bytes',
      'Content-Length': chunkSize,
      'Content-Type':   'audio/mpeg',
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': total,
      'Content-Type':   'audio/mpeg',
      'Accept-Ranges':  'bytes',
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

// ── Songs ─────────────────────────────────────────────────────────────────────
router.get('/songs', optionalAuth, (req, res) => {
  const songs = db.getAllSongs();
  if (req.user) {
    const liked = new Set(db.getLikedSongs(req.user.id).map(s => s.id));
    ok(res, songs.map(s => ({ ...s, liked: liked.has(s.id) })));
  } else {
    ok(res, songs);
  }
});

router.get('/songs/top', optionalAuth, (req, res) => {
  ok(res, db.getTopSongs(parseInt(req.query.limit) || 10));
});

router.get('/songs/search', optionalAuth, (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) return ok(res, []);
  const results = db.searchSongs(q);
  if (req.user) {
    const liked = new Set(db.getLikedSongs(req.user.id).map(s => s.id));
    ok(res, results.map(s => ({ ...s, liked: liked.has(s.id) })));
  } else {
    ok(res, results);
  }
});

router.get('/songs/genre/:genre', (req, res) => {
  ok(res, db.getSongsByGenre(req.params.genre));
});

router.get('/songs/:id', optionalAuth, (req, res) => {
  const song = db.getSongById(req.params.id);
  if (!song) return err(res, 'Song not found', 404);
  if (req.user) song.liked = db.isLiked(req.user.id, song.id);
  ok(res, song);
});

router.post('/songs/:id/play', requireAuth, (req, res) => {
  const song = db.getSongById(req.params.id);
  if (!song) return err(res, 'Song not found', 404);
  db.incrementPlays(req.params.id);
  db.addToHistory(req.user.id, req.params.id, uuidv4());
  ok(res, { plays: song.plays + 1 });
});

router.post('/songs/upload', requireAuth,
  upload.fields([{ name: 'audio', maxCount: 1 }, { name: 'cover', maxCount: 1 }]),
  (req, res) => {
    const { title, artist, album, genre, duration } = req.body;
    if (!title || !artist) return err(res, 'title and artist are required');
    const audioFile = req.files?.audio?.[0];
    const coverFile = req.files?.cover?.[0];
    const song = {
      id: uuidv4(), title: title.trim(), artist: artist.trim(),
      album: (album || artist).trim(), genre: (genre || 'Pop').trim(),
      duration: parseInt(duration) || 0,
      audio_url: audioFile ? `/audio/${audioFile.filename}` : '',
      cover_url: coverFile ? `/covers/${coverFile.filename}` : '',
      plays: 0,
    };
    db.insertSong(song);
    ok(res, song);
  }
);

router.delete('/songs/:id', requireAuth, (req, res) => {
  if (!db.getSongById(req.params.id)) return err(res, 'Song not found', 404);
  db.deleteSong(req.params.id);
  ok(res, { deleted: req.params.id });
});

// ── Playlists ─────────────────────────────────────────────────────────────────
router.get('/playlists', optionalAuth, (req, res) => {
  ok(res, db.getAllPlaylists());
});

router.get('/playlists/mine', requireAuth, (req, res) => {
  ok(res, db.getUserPlaylists(req.user.id));
});

router.get('/playlists/:id', optionalAuth, (req, res) => {
  const pl = db.getPlaylistById(req.params.id);
  if (!pl) return err(res, 'Playlist not found', 404);
  ok(res, pl);
});

router.post('/playlists', requireAuth, (req, res) => {
  const { name, description, is_public } = req.body;
  if (!name) return err(res, 'name is required');
  const pl = { id: uuidv4(), user_id: req.user.id, name: name.trim(), description: (description||'').trim(), cover_url:'', is_public };
  db.insertPlaylist(pl);
  ok(res, pl);
});

router.post('/playlists/:id/songs', requireAuth, (req, res) => {
  const { songId } = req.body;
  if (!songId) return err(res, 'songId is required');
  const pl = db.getPlaylistById(req.params.id);
  if (!pl) return err(res, 'Playlist not found', 404);
  if (pl.user_id !== req.user.id) return err(res, 'Forbidden', 403);
  if (!db.getSongById(songId)) return err(res, 'Song not found', 404);
  db.addSongToPlaylist(req.params.id, songId);
  ok(res, db.getPlaylistById(req.params.id));
});

router.delete('/playlists/:id/songs/:sid', requireAuth, (req, res) => {
  const pl = db.getPlaylistById(req.params.id);
  if (!pl) return err(res, 'Playlist not found', 404);
  if (pl.user_id !== req.user.id) return err(res, 'Forbidden', 403);
  db.removeSongFromPlaylist(req.params.id, req.params.sid);
  ok(res, { removed: req.params.sid });
});

router.delete('/playlists/:id', requireAuth, (req, res) => {
  const pl = db.getPlaylistById(req.params.id);
  if (!pl) return err(res, 'Playlist not found', 404);
  if (pl.user_id !== req.user.id) return err(res, 'Forbidden', 403);
  db.deletePlaylist(req.params.id);
  ok(res, { deleted: req.params.id });
});

// ── Liked Songs ───────────────────────────────────────────────────────────────
router.get('/liked', requireAuth, (req, res) => {
  ok(res, db.getLikedSongs(req.user.id));
});

router.get('/liked/:songId/status', requireAuth, (req, res) => {
  ok(res, { liked: db.isLiked(req.user.id, req.params.songId) });
});

router.post('/liked/:songId', requireAuth, (req, res) => {
  if (!db.getSongById(req.params.songId)) return err(res, 'Song not found', 404);
  db.likeSong(req.user.id, req.params.songId);
  ok(res, { liked: true });
});

router.delete('/liked/:songId', requireAuth, (req, res) => {
  db.unlikeSong(req.user.id, req.params.songId);
  ok(res, { liked: false });
});

// ── History ───────────────────────────────────────────────────────────────────
router.get('/history', requireAuth, (req, res) => {
  ok(res, db.getRecentlyPlayed(req.user.id, parseInt(req.query.limit) || 20));
});

module.exports = router;
