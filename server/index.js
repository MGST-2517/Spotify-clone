const express   = require('express');
const cors      = require('cors');
const path      = require('path');
const http      = require('http');
const { Server } = require('socket.io');
const { getDb } = require('./db');
const apiRouter  = require('./routes/api');
const authRouter = require('./routes/auth');
const { verifyToken } = require('./middleware/auth');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, { cors: { origin: '*' } });
const PORT   = process.env.PORT || 3000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Static files ──────────────────────────────────────────────────────────────
app.use('/audio',  express.static(path.join(__dirname, '../public/audio')));
app.use('/covers', express.static(path.join(__dirname, '../public/covers')));
app.use(express.static(path.join(__dirname, '../client')));

// ── REST API ──────────────────────────────────────────────────────────────────
app.use('/api',      apiRouter);
app.use('/api/auth', authRouter);
app.get('/health', (_, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));
app.get('*', (_, res) => res.sendFile(path.join(__dirname, '../client/index.html')));

// ── Error handler ─────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[ERR]', err.message);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

// ── Socket.io — Real-time activity ───────────────────────────────────────────
// Map: userId → Set of socketIds
const userSockets = new Map();

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error('Auth required'));
  try {
    socket.user = verifyToken(token);
    next();
  } catch {
    next(new Error('Invalid token'));
  }
});

io.on('connection', socket => {
  const uid = socket.user.id;
  if (!userSockets.has(uid)) userSockets.set(uid, new Set());
  userSockets.get(uid).add(socket.id);

  console.log(`🔌 ${socket.user.username} connected (${socket.id})`);

  // Client tells us they started playing a song
  socket.on('now_playing', ({ songId, songTitle, artist, coverUrl }) => {
    // Broadcast to all followers who are online
    const { getFollowers } = require('./db');
    const followers = getFollowers(uid);
    const payload   = {
      userId:    uid,
      username:  socket.user.username,
      songId, songTitle, artist, coverUrl,
      timestamp: new Date().toISOString(),
    };
    followers.forEach(f => {
      const sockets = userSockets.get(f.id);
      if (sockets) sockets.forEach(sid => io.to(sid).emit('friend_playing', payload));
    });
  });

  socket.on('disconnect', () => {
    userSockets.get(uid)?.delete(socket.id);
    if (!userSockets.get(uid)?.size) userSockets.delete(uid);
    console.log(`🔌 ${socket.user.username} disconnected`);
  });
});

// ── Boot ──────────────────────────────────────────────────────────────────────
async function start() {
  await getDb();
  server.listen(PORT, () => {
    console.log(`\n🎵  Spotify Clone v2.0  →  http://localhost:${PORT}`);
    console.log(`📡  REST API            →  http://localhost:${PORT}/api`);
    console.log(`⚡  WebSocket           →  ws://localhost:${PORT}\n`);
  });
}

start().catch(e => { console.error(e); process.exit(1); });
