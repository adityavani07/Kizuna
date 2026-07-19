const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate } = require('../middleware/auth');
const { validate, updateProfileSchema, reportSchema } = require('../middleware/validate');
const { avatarUpload, bannerUpload } = require('../middleware/upload');

const router = express.Router();
const prisma = new PrismaClient();

// Helper to safely parse JSON strings from SQLite
function parseJson(val, fallback) {
  if (Array.isArray(val) || (typeof val === 'object' && val !== null)) return val;
  try { return JSON.parse(val); } catch { return fallback; }
}

function parseUser(user) {
  if (!user) return user;
  return {
    ...user,
    interests: parseJson(user.interests, []),
    socialLinks: parseJson(user.socialLinks, {}),
  };
}

// Search users by city — MUST be before /:id to avoid route conflict
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { city, q, page = 1, limit = 20 } = req.query;
    const where = {};
    if (city) where.city = city;
    if (q) {
      where.OR = [
        { username: { contains: q } },
        { displayName: { contains: q } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true, username: true, displayName: true, avatar: true,
        city: true, area: true, state: true, isVerified: true,
        trustScore: true, trustLevel: true, interests: true,
        isOnline: true, mood: true,
      },
      skip: (page - 1) * limit,
      take: parseInt(limit),
      orderBy: { trustScore: 'desc' },
    });

    res.json({ users: users.map(parseUser), page: parseInt(page), limit: parseInt(limit) });
  } catch (err) { next(err); }
});

// Update profile — MUST be before /:id
router.patch('/me', authenticate, validate(updateProfileSchema), async (req, res, next) => {
  try {
    const updates = { ...req.body };

    // Check username uniqueness if changing
    if (updates.username) {
      const existing = await prisma.user.findFirst({ where: { username: updates.username, NOT: { id: req.userId } } });
      if (existing) return res.status(409).json({ error: 'Username taken' });
    }

    // Serialize arrays/objects for SQLite
    if (updates.interests) updates.interests = JSON.stringify(updates.interests);
    if (updates.socialLinks) updates.socialLinks = JSON.stringify(updates.socialLinks);

    const user = await prisma.user.update({
      where: { id: req.userId },
      data: updates,
      select: {
        id: true, username: true, displayName: true, avatar: true, banner: true,
        bio: true, mood: true, customStatus: true, pronouns: true,
        city: true, area: true, state: true, isVerified: true,
        trustScore: true, trustLevel: true, interests: true, socialLinks: true,
        themeColor: true, bannerIndex: true,
      },
    });
    res.json(parseUser(user));
  } catch (err) { next(err); }
});

// Upload avatar
router.post('/me/avatar', authenticate, (req, res, next) => {
  avatarUpload(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    try {
      const avatarUrl = `/uploads/avatars/${req.file.filename}`;
      const user = await prisma.user.update({
        where: { id: req.userId },
        data: { avatar: avatarUrl },
        select: { id: true, avatar: true },
      });
      res.json({ avatar: user.avatar });
    } catch (e) { next(e); }
  });
});

// Upload banner
router.post('/me/banner', authenticate, (req, res, next) => {
  bannerUpload(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    try {
      const bannerUrl = `/uploads/banners/${req.file.filename}`;
      const user = await prisma.user.update({
        where: { id: req.userId },
        data: { banner: bannerUrl },
        select: { id: true, banner: true },
      });
      res.json({ banner: user.banner });
    } catch (e) { next(e); }
  });
});

// Report user
router.post('/report', authenticate, validate(reportSchema), async (req, res, next) => {
  try {
    const report = await prisma.report.create({
      data: { ...req.body, reporterId: req.userId },
    });

    // Decrease trust score of reported user
    await prisma.user.update({
      where: { id: req.body.reportedUserId },
      data: { trustScore: { decrement: 2 } },
    });
    await prisma.trustLog.create({
      data: { userId: req.body.reportedUserId, scoreChange: -2, reason: `Report: ${req.body.reason}` },
    });

    res.status(201).json({ message: 'Report submitted', reportId: report.id });
  } catch (err) { next(err); }
});

// ─── FRIENDSHIP ROUTES ────────────────────────────────────────

// Get friendship status
router.get('/:id/friendship-status', authenticate, async (req, res, next) => {
  try {
    if (req.params.id === req.userId) return res.json({ status: 'none' });

    const friendship = await prisma.friendship.findFirst({
      where: {
        OR: [
          { userId: req.userId, friendId: req.params.id },
          { userId: req.params.id, friendId: req.userId },
        ],
      },
    });

    if (!friendship) return res.json({ status: 'none' });
    if (friendship.status === 'accepted') return res.json({ status: 'accepted' });
    
    // If pending, who sent it?
    if (friendship.actionUserId === req.userId) {
      return res.json({ status: 'pending_sent' });
    } else {
      return res.json({ status: 'pending_received' });
    }
  } catch (err) { next(err); }
});

// Send or Accept friend request
router.post('/:id/friend', authenticate, async (req, res, next) => {
  try {
    const targetId = req.params.id;
    if (targetId === req.userId) return res.status(400).json({ error: 'Cannot add yourself' });

    const existing = await prisma.friendship.findFirst({
      where: {
        OR: [
          { userId: req.userId, friendId: targetId },
          { userId: targetId, friendId: req.userId },
        ],
      },
    });

    if (existing) {
      if (existing.status === 'accepted') return res.json({ status: 'accepted' });
      
      if (existing.actionUserId === req.userId) {
        return res.status(400).json({ error: 'Request already sent' });
      } else {
        // Accept the request
        await prisma.friendship.update({
          where: { id: existing.id },
          data: { status: 'accepted', actionUserId: req.userId },
        });

        // Remove the pending friend request notification
        const notifs = await prisma.notification.findMany({
          where: { userId: req.userId, type: 'friend_request' }
        });
        for (const n of notifs) {
          if (n.data && JSON.parse(n.data).userId === targetId) {
            await prisma.notification.delete({ where: { id: n.id } });
          }
        }

        // Send accepted notification
        const currentUser = await prisma.user.findUnique({ where: { id: req.userId } });
        await prisma.notification.create({
          data: {
            userId: targetId,
            type: 'social',
            title: 'Friend Request Accepted',
            body: `${currentUser.displayName} accepted your friend request!`,
            data: JSON.stringify({ userId: req.userId }),
          },
        });
        const io = req.app.get('io');
        if (io) io.to(`user:${targetId}`).emit('notification');

        return res.json({ status: 'accepted' });
      }
    }

    // Create new pending request
    await prisma.friendship.create({
      data: {
        userId: req.userId,
        friendId: targetId,
        status: 'pending',
        actionUserId: req.userId,
      },
    });

    // Notify the target user
    const currentUser = await prisma.user.findUnique({ where: { id: req.userId } });
    await prisma.notification.create({
      data: {
        userId: targetId,
        type: 'friend_request',
        title: 'New Friend Request',
        body: `${currentUser.displayName} wants to be your friend.`,
        data: JSON.stringify({ userId: req.userId }),
      },
    });
    const io = req.app.get('io');
    if (io) io.to(`user:${targetId}`).emit('notification');

    res.status(201).json({ status: 'pending_sent' });
  } catch (err) { next(err); }
});

// Remove friend / Cancel request / Decline request
router.delete('/:id/friend', authenticate, async (req, res, next) => {
  try {
    const targetId = req.params.id;
    const existing = await prisma.friendship.findFirst({
      where: {
        OR: [
          { userId: req.userId, friendId: targetId },
          { userId: targetId, friendId: req.userId },
        ],
      },
    });

    if (existing) {
      await prisma.friendship.delete({ where: { id: existing.id } });

      // Remove any pending friend request notifications between these two users
      const notifs1 = await prisma.notification.findMany({ where: { userId: req.userId, type: 'friend_request' } });
      for (const n of notifs1) {
        if (n.data && JSON.parse(n.data).userId === targetId) {
          await prisma.notification.delete({ where: { id: n.id } });
        }
      }
      
      const notifs2 = await prisma.notification.findMany({ where: { userId: targetId, type: 'friend_request' } });
      for (const n of notifs2) {
        if (n.data && JSON.parse(n.data).userId === req.userId) {
          await prisma.notification.delete({ where: { id: n.id } });
        }
      }
    }
    res.json({ status: 'none' });
  } catch (err) { next(err); }
});

// Get user profile — MUST be after /me and /report
router.get('/:id', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        id: true, username: true, displayName: true, avatar: true, banner: true,
        bio: true, mood: true, customStatus: true, pronouns: true,
        city: true, area: true, state: true, isVerified: true,
        trustScore: true, trustLevel: true, interests: true, socialLinks: true,
        themeColor: true, bannerIndex: true, isOnline: true, lastActive: true, createdAt: true,
        _count: { select: { posts: true, events: true, communityMembers: true, meetupParticipants: true } },
      },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(parseUser(user));
  } catch (err) { next(err); }
});

// Get user's trust history
router.get('/:id/trust-history', authenticate, async (req, res, next) => {
  try {
    const logs = await prisma.trustLog.findMany({
      where: { userId: req.params.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json(logs);
  } catch (err) { next(err); }
});

module.exports = router;
