const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Get user notifications
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { page = 1, limit = 30, unreadOnly } = req.query;
    const where = { userId: req.userId };
    if (unreadOnly === 'true') where.read = false;

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (parseInt(page) - 1) * parseInt(limit),
        take: parseInt(limit),
      }),
      prisma.notification.count({ where: { userId: req.userId, read: false } }),
    ]);

    const parsed = notifications.map(n => ({
      ...n,
      data: n.data ? (() => { try { return JSON.parse(n.data); } catch { return null; } })() : null,
    }));

    res.json({ notifications: parsed, unreadCount });
  } catch (err) { next(err); }
});

// Mark single notification as read
router.patch('/:id/read', authenticate, async (req, res, next) => {
  try {
    await prisma.notification.update({
      where: { id: req.params.id, userId: req.userId },
      data: { read: true },
    });
    res.json({ success: true });
  } catch (err) { next(err); }
});

// Mark all as read
router.post('/read-all', authenticate, async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.userId, read: false },
      data: { read: true },
    });
    res.json({ success: true });
  } catch (err) { next(err); }
});

// Delete notification
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    await prisma.notification.delete({ where: { id: req.params.id, userId: req.userId } });
    res.json({ success: true });
  } catch (err) { next(err); }
});

module.exports = router;
