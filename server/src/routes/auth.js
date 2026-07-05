const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const { validate, registerSchema, loginSchema } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Helper to safely parse JSON strings from SQLite
function parseJson(val, fallback) {
  if (Array.isArray(val) || (typeof val === 'object' && val !== null)) return val;
  try { return JSON.parse(val); } catch { return fallback; }
}
function parseUser(user) {
  if (!user) return user;
  return { ...user, interests: parseJson(user.interests, []), socialLinks: parseJson(user.socialLinks, {}) };
}

function generateTokens(userId, role = 'user') {
  const accessToken = jwt.sign({ userId, role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '15m' });
  const refreshToken = jwt.sign({ userId, role }, process.env.JWT_REFRESH_SECRET, { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' });
  return { accessToken, refreshToken };
}

// Register
router.post('/register', validate(registerSchema), async (req, res, next) => {
  try {
    const { email, phone, username, displayName, password, city, area, state } = req.body;

    // Check existing
    const existing = await prisma.user.findFirst({
      where: { OR: [
        ...(email ? [{ email }] : []),
        ...(phone ? [{ phone }] : []),
        { username },
      ]},
    });
    if (existing) {
      if (existing.username === username) return res.status(409).json({ error: 'Username taken' });
      if (existing.email === email) return res.status(409).json({ error: 'Email already registered' });
      if (existing.phone === phone) return res.status(409).json({ error: 'Phone already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { email, phone, username, displayName, passwordHash, city, area, state },
      select: { id: true, username: true, displayName: true, city: true, state: true, trustScore: true, trustLevel: true, isVerified: true, createdAt: true },
    });

    const tokens = generateTokens(user.id);

    // Create initial trust log
    await prisma.trustLog.create({ data: { userId: user.id, scoreChange: 50, reason: 'Account created' } });

    res.status(201).json({ user, ...tokens });
  } catch (err) { next(err); }
});

// Login
router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { identifier, password } = req.body;
    const user = await prisma.user.findFirst({
      where: { OR: [{ email: identifier }, { phone: identifier }, { username: identifier }] },
    });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    // Update online status
    await prisma.user.update({ where: { id: user.id }, data: { isOnline: true, lastActive: new Date() } });

    const tokens = generateTokens(user.id);
    const { passwordHash, verificationToken, ...safeUser } = user;
    res.json({ user: parseUser(safeUser), ...tokens });
  } catch (err) { next(err); }
});

// Refresh token
router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const tokens = generateTokens(decoded.userId, decoded.role);
    res.json(tokens);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid refresh token' });
  }
});

// Get current user
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true, email: true, phone: true, username: true, displayName: true,
        avatar: true, banner: true, bio: true, mood: true, customStatus: true, pronouns: true,
        city: true, area: true, state: true, isVerified: true, trustScore: true, trustLevel: true,
        gender: true, interests: true, socialLinks: true, themeColor: true, bannerIndex: true,
        isOnline: true, lastActive: true, createdAt: true,
      },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(parseUser(user));
  } catch (err) { next(err); }
});

// Logout
router.post('/logout', authenticate, async (req, res, next) => {
  try {
    await prisma.user.update({ where: { id: req.userId }, data: { isOnline: false, lastActive: new Date() } });
    res.json({ message: 'Logged out' });
  } catch (err) { next(err); }
});

module.exports = router;
