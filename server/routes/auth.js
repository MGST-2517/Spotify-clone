/**
 * routes/auth.js
 *
 * POST /api/auth/register   – create account
 * POST /api/auth/login      – get JWT
 * GET  /api/auth/me         – current user profile
 * GET  /api/auth/users      – browse users
 * GET  /api/auth/users/:id  – public profile
 * POST /api/auth/follow/:id – follow a user
 * DELETE /api/auth/follow/:id – unfollow
 * GET  /api/auth/activity   – friends' recent plays
 */

const express  = require('express');
const bcrypt   = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');

const router = express.Router();

function ok(res, data)          { res.json({ success: true, data }); }
function err(res, msg, s = 400) { res.status(s).json({ success: false, error: msg }); }

// Colours used for default avatars
const AVATAR_COLOURS = ['#1DB954','#E91429','#509BF5','#F59B23','#BC5900','#503750'];

// ── Register ──────────────────────────────────────────────────────────────────
router.post('/register', async (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password)
    return err(res, 'username, email and password are required');
  if (password.length < 6)
    return err(res, 'Password must be at least 6 characters');
  if (db.getUserByEmail(email))
    return err(res, 'Email already registered');
  if (db.getUserByUsername(username))
    return err(res, 'Username taken');

  const hash   = await bcrypt.hash(password, 10);
  const colour = AVATAR_COLOURS[Math.floor(Math.random() * AVATAR_COLOURS.length)];
  const user   = { id: uuidv4(), username: username.trim(), email: email.toLowerCase().trim(), password: hash, avatar: colour };
  db.createUser(user);

  const token = signToken({ id: user.id, username: user.username });
  ok(res, { token, user: { id: user.id, username: user.username, email: user.email, avatar: colour } });
});

// ── Login ─────────────────────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return err(res, 'email and password are required');

  const user = db.getUserByEmail(email.toLowerCase().trim());
  if (!user) return err(res, 'Invalid email or password', 401);

  const match = await bcrypt.compare(password, user.password);
  if (!match) return err(res, 'Invalid email or password', 401);

  const token = signToken({ id: user.id, username: user.username });
  ok(res, {
    token,
    user: { id: user.id, username: user.username, email: user.email, avatar: user.avatar },
  });
});

// ── Me ────────────────────────────────────────────────────────────────────────
router.get('/me', requireAuth, (req, res) => {
  const user = db.getUserById(req.user.id);
  if (!user) return err(res, 'User not found', 404);
  const following = db.getFollowing(user.id);
  const followers = db.getFollowers(user.id);
  const playlists = db.getUserPlaylists(user.id);
  const liked     = db.getLikedSongs(user.id);
  ok(res, { ...user, following, followers, playlists, likedCount: liked.length });
});

// ── Browse users ──────────────────────────────────────────────────────────────
router.get('/users', requireAuth, (req, res) => {
  const users = db.getAllUsers().filter(u => u.id !== req.user.id);
  const withFollow = users.map(u => ({
    ...u,
    isFollowing: db.isFollowing(req.user.id, u.id),
  }));
  ok(res, withFollow);
});

// ── Public profile ────────────────────────────────────────────────────────────
router.get('/users/:id', requireAuth, (req, res) => {
  const user = db.getUserById(req.params.id);
  if (!user) return err(res, 'User not found', 404);
  const playlists = db.getUserPlaylists(req.params.id).filter(p => p.is_public);
  ok(res, {
    ...user,
    playlists,
    followerCount:  db.getFollowers(req.params.id).length,
    followingCount: db.getFollowing(req.params.id).length,
    isFollowing:    db.isFollowing(req.user.id, req.params.id),
  });
});

// ── Follow / Unfollow ─────────────────────────────────────────────────────────
router.post('/follow/:id', requireAuth, (req, res) => {
  if (req.params.id === req.user.id) return err(res, 'Cannot follow yourself');
  if (!db.getUserById(req.params.id)) return err(res, 'User not found', 404);
  db.followUser(req.user.id, req.params.id);
  ok(res, { following: true });
});

router.delete('/follow/:id', requireAuth, (req, res) => {
  db.unfollowUser(req.user.id, req.params.id);
  ok(res, { following: false });
});

// ── Activity feed ─────────────────────────────────────────────────────────────
router.get('/activity', requireAuth, (req, res) => {
  ok(res, db.getFriendActivity(req.user.id));
});

module.exports = router;
