const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../data/spotify.db');
let db = null;

async function getDb() {
  if (db) return db;
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
  } else {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    db = new SQL.Database();
  }
  createTables();
  return db;
}

function createTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id         TEXT PRIMARY KEY,
      username   TEXT NOT NULL UNIQUE,
      email      TEXT NOT NULL UNIQUE,
      password   TEXT NOT NULL,
      avatar     TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS songs (
      id         TEXT PRIMARY KEY,
      title      TEXT NOT NULL,
      artist     TEXT NOT NULL,
      album      TEXT NOT NULL,
      duration   INTEGER NOT NULL DEFAULT 0,
      cover_url  TEXT NOT NULL DEFAULT '',
      audio_url  TEXT NOT NULL DEFAULT '',
      genre      TEXT NOT NULL DEFAULT 'Pop',
      plays      INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS playlists (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL,
      name        TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      cover_url   TEXT NOT NULL DEFAULT '',
      is_public   INTEGER NOT NULL DEFAULT 1,
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS playlist_songs (
      playlist_id TEXT NOT NULL,
      song_id     TEXT NOT NULL,
      position    INTEGER NOT NULL DEFAULT 0,
      added_at    TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (playlist_id, song_id),
      FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE,
      FOREIGN KEY (song_id)     REFERENCES songs(id)     ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS liked_songs (
      user_id    TEXT NOT NULL,
      song_id    TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, song_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (song_id) REFERENCES songs(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS play_history (
      id         TEXT PRIMARY KEY,
      user_id    TEXT NOT NULL,
      song_id    TEXT NOT NULL,
      played_at  TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (song_id) REFERENCES songs(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS follows (
      follower_id  TEXT NOT NULL,
      following_id TEXT NOT NULL,
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (follower_id, following_id),
      FOREIGN KEY (follower_id)  REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  save();
}

function save() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function all(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function get(sql, params = []) { return all(sql, params)[0] || null; }
function run(sql, params = []) { db.run(sql, params); save(); }

// ── Users ─────────────────────────────────────────────────────────────────────
function createUser(u) { run('INSERT INTO users (id,username,email,password,avatar) VALUES (?,?,?,?,?)', [u.id,u.username,u.email,u.password,u.avatar||'']); }
function getUserById(id) { return get('SELECT id,username,email,avatar,created_at FROM users WHERE id=?', [id]); }
function getUserByEmail(email) { return get('SELECT * FROM users WHERE email=?', [email]); }
function getUserByUsername(username) { return get('SELECT * FROM users WHERE username=?', [username]); }
function getAllUsers() { return all('SELECT id,username,email,avatar,created_at FROM users ORDER BY created_at DESC'); }

// ── Songs ─────────────────────────────────────────────────────────────────────
function getAllSongs() { return all('SELECT * FROM songs ORDER BY created_at DESC'); }
function getSongById(id) { return get('SELECT * FROM songs WHERE id=?', [id]); }
function searchSongs(q) { const l=`%${q}%`; return all('SELECT * FROM songs WHERE title LIKE ? OR artist LIKE ? OR album LIKE ? ORDER BY plays DESC',[l,l,l]); }
function getSongsByGenre(genre) { return all('SELECT * FROM songs WHERE genre=? ORDER BY plays DESC',[genre]); }
function getTopSongs(limit=10) { return all('SELECT * FROM songs ORDER BY plays DESC LIMIT ?',[limit]); }
function insertSong(s) { run('INSERT INTO songs (id,title,artist,album,duration,cover_url,audio_url,genre,plays) VALUES (?,?,?,?,?,?,?,?,?)',[s.id,s.title,s.artist,s.album,s.duration,s.cover_url,s.audio_url,s.genre,s.plays||0]); }
function incrementPlays(id) { run('UPDATE songs SET plays=plays+1 WHERE id=?',[id]); }
function deleteSong(id) { run('DELETE FROM songs WHERE id=?',[id]); }

// ── Playlists ─────────────────────────────────────────────────────────────────
function getAllPlaylists() { return all('SELECT p.*,u.username FROM playlists p JOIN users u ON p.user_id=u.id WHERE p.is_public=1 ORDER BY p.created_at DESC'); }
function getUserPlaylists(userId) { return all('SELECT * FROM playlists WHERE user_id=? ORDER BY created_at DESC',[userId]); }
function getPlaylistById(id) {
  const pl = get('SELECT p.*,u.username FROM playlists p JOIN users u ON p.user_id=u.id WHERE p.id=?',[id]);
  if (!pl) return null;
  pl.songs = all('SELECT s.* FROM songs s JOIN playlist_songs ps ON s.id=ps.song_id WHERE ps.playlist_id=? ORDER BY ps.position',[id]);
  return pl;
}
function insertPlaylist(pl) { run('INSERT INTO playlists (id,user_id,name,description,cover_url,is_public) VALUES (?,?,?,?,?,?)',[pl.id,pl.user_id,pl.name,pl.description||'',pl.cover_url||'',pl.is_public===false?0:1]); }
function addSongToPlaylist(plId, songId) {
  const m = get('SELECT MAX(position) as m FROM playlist_songs WHERE playlist_id=?',[plId]);
  const pos = m?.m != null ? m.m+1 : 0;
  run('INSERT OR IGNORE INTO playlist_songs (playlist_id,song_id,position) VALUES (?,?,?)',[plId,songId,pos]);
}
function removeSongFromPlaylist(plId, songId) { run('DELETE FROM playlist_songs WHERE playlist_id=? AND song_id=?',[plId,songId]); }
function deletePlaylist(id) { run('DELETE FROM playlists WHERE id=?',[id]); }

// ── Liked Songs ───────────────────────────────────────────────────────────────
function getLikedSongs(userId) { return all('SELECT s.* FROM songs s JOIN liked_songs ls ON s.id=ls.song_id WHERE ls.user_id=? ORDER BY ls.created_at DESC',[userId]); }
function likeSong(userId,songId) { run('INSERT OR IGNORE INTO liked_songs (user_id,song_id) VALUES (?,?)',[userId,songId]); }
function unlikeSong(userId,songId) { run('DELETE FROM liked_songs WHERE user_id=? AND song_id=?',[userId,songId]); }
function isLiked(userId,songId) { return !!get('SELECT 1 FROM liked_songs WHERE user_id=? AND song_id=?',[userId,songId]); }

// ── Play History ──────────────────────────────────────────────────────────────
function addToHistory(userId, songId, histId) { run('INSERT INTO play_history (id,user_id,song_id) VALUES (?,?,?)',[histId,userId,songId]); }
function getRecentlyPlayed(userId, limit=20) {
  return all(`SELECT DISTINCT s.*, ph.played_at FROM songs s
    JOIN play_history ph ON s.id=ph.song_id
    WHERE ph.user_id=?
    GROUP BY s.id ORDER BY MAX(ph.played_at) DESC LIMIT ?`,[userId,limit]);
}

// ── Friends / Activity ────────────────────────────────────────────────────────
function followUser(followerId, followingId) { run('INSERT OR IGNORE INTO follows (follower_id,following_id) VALUES (?,?)',[followerId,followingId]); }
function unfollowUser(followerId, followingId) { run('DELETE FROM follows WHERE follower_id=? AND following_id=?',[followerId,followingId]); }
function getFollowing(userId) { return all('SELECT u.id,u.username,u.avatar FROM users u JOIN follows f ON u.id=f.following_id WHERE f.follower_id=?',[userId]); }
function getFollowers(userId) { return all('SELECT u.id,u.username,u.avatar FROM users u JOIN follows f ON u.id=f.follower_id WHERE f.following_id=?',[userId]); }
function isFollowing(followerId, followingId) { return !!get('SELECT 1 FROM follows WHERE follower_id=? AND following_id=?',[followerId,followingId]); }

// Friends activity feed — what people you follow are playing
function getFriendActivity(userId) {
  return all(`SELECT ph.played_at, u.id as user_id, u.username, u.avatar,
    s.id as song_id, s.title, s.artist, s.cover_url
    FROM play_history ph
    JOIN follows f ON ph.user_id = f.following_id
    JOIN users u ON u.id = ph.user_id
    JOIN songs s ON s.id = ph.song_id
    WHERE f.follower_id = ?
    ORDER BY ph.played_at DESC LIMIT 30`, [userId]);
}

module.exports = {
  getDb, save,
  createUser, getUserById, getUserByEmail, getUserByUsername, getAllUsers,
  getAllSongs, getSongById, searchSongs, getSongsByGenre, getTopSongs,
  insertSong, incrementPlays, deleteSong,
  getAllPlaylists, getUserPlaylists, getPlaylistById, insertPlaylist,
  addSongToPlaylist, removeSongFromPlaylist, deletePlaylist,
  getLikedSongs, likeSong, unlikeSong, isLiked,
  addToHistory, getRecentlyPlayed,
  followUser, unfollowUser, getFollowing, getFollowers, isFollowing, getFriendActivity,
};
