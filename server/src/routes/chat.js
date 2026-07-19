const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate } = require('../middleware/auth');
const { validate, sendMessageSchema } = require('../middleware/validate');

const router = express.Router();
const prisma = new PrismaClient();

// Get user's chat rooms
router.get('/rooms', authenticate, async (req, res, next) => {
  try {
    const memberships = await prisma.chatMember.findMany({
      where: { userId: req.userId },
      include: {
        room: {
          include: {
            members: {
              include: { user: { select: { id: true, username: true, displayName: true, avatar: true, isOnline: true } } },
              take: 5,
            },
            messages: { orderBy: { createdAt: 'desc' }, take: 1 },
          },
        },
      },
      orderBy: { room: { createdAt: 'desc' } },
    });

    const rooms = await Promise.all(memberships.map(async (m) => {
      const lastMessage = m.room.messages[0] || null;
      // For DMs, get the other user's info
      const otherMembers = m.room.members.filter(member => member.userId !== req.userId);
      const dmPartner = m.room.type === 'dm' ? otherMembers[0]?.user : null;

      const unreadCount = await prisma.message.count({
        where: { roomId: m.room.id, createdAt: { gt: m.lastRead }, NOT: { senderId: req.userId } },
      });

      const partnerLastRead = m.room.type === 'dm' ? otherMembers[0]?.lastRead : null;

      return {
        id: m.room.id,
        type: m.room.type,
        name: m.room.type === 'dm' ? dmPartner?.displayName : m.room.name,
        avatar: m.room.type === 'dm' ? dmPartner?.avatar : null,
        partnerId: m.room.type === 'dm' ? dmPartner?.id : null,
        partnerUsername: m.room.type === 'dm' ? dmPartner?.username : null,
        isOnline: m.room.type === 'dm' ? dmPartner?.isOnline : undefined,
        partnerLastRead: partnerLastRead,
        lastMessage: lastMessage ? { content: lastMessage.content, senderId: lastMessage.senderId, createdAt: lastMessage.createdAt } : null,
        unreadCount,
        memberCount: m.room.members.length,
        joinedAt: m.joinedAt,
      };
    }));

    // Sort by last message time
    rooms.sort((a, b) => {
      const timeA = a.lastMessage?.createdAt || new Date(0);
      const timeB = b.lastMessage?.createdAt || new Date(0);
      return new Date(timeB) - new Date(timeA);
    });

    res.json({ rooms });
  } catch (err) { next(err); }
});

// Get messages for a room
router.get('/rooms/:id/messages', authenticate, async (req, res, next) => {
  try {
    const { before, limit = 50 } = req.query;

    // Verify membership
    const member = await prisma.chatMember.findUnique({
      where: { roomId_userId: { roomId: req.params.id, userId: req.userId } },
    });
    if (!member) return res.status(403).json({ error: 'Not a member of this chat' });

    const where = { roomId: req.params.id };
    if (before) where.createdAt = { lt: new Date(before) };

    const messages = await prisma.message.findMany({
      where,
      include: { sender: { select: { id: true, username: true, displayName: true, avatar: true } } },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit),
    });

    // Update last read
    await prisma.chatMember.update({
      where: { roomId_userId: { roomId: req.params.id, userId: req.userId } },
      data: { lastRead: new Date() },
    });

    res.json({ messages: messages.reverse() });
  } catch (err) { next(err); }
});

// Send message (REST fallback — primary sending via Socket.IO)
router.post('/rooms/:id/messages', authenticate, validate(sendMessageSchema), async (req, res, next) => {
  try {
    const member = await prisma.chatMember.findUnique({
      where: { roomId_userId: { roomId: req.params.id, userId: req.userId } },
    });
    if (!member) return res.status(403).json({ error: 'Not a member of this chat' });

    const message = await prisma.message.create({
      data: { roomId: req.params.id, senderId: req.userId, ...req.body },
      include: { sender: { select: { id: true, username: true, displayName: true, avatar: true } } },
    });

    // Broadcast via Socket.IO
    const io = req.app.get('io');
    if (io) io.to(`room:${req.params.id}`).emit('new-message', message);

    res.status(201).json(message);
  } catch (err) { next(err); }
});

// Create or get DM room
router.post('/dm', authenticate, async (req, res, next) => {
  try {
    const { targetUserId } = req.body;
    if (!targetUserId) return res.status(400).json({ error: 'Target user ID required' });
    if (targetUserId === req.userId) return res.status(400).json({ error: 'Cannot DM yourself' });

    // Check if DM room already exists between these users
    const existingRooms = await prisma.chatRoom.findMany({
      where: {
        type: 'dm',
        members: { every: { userId: { in: [req.userId, targetUserId] } } },
      },
      include: { members: true },
    });

    const existingDm = existingRooms.find(r => r.members.length === 2);
    if (existingDm) return res.json({ roomId: existingDm.id, existing: true });

    // Check if friendship exists and is accepted
    const friendship = await prisma.friendship.findFirst({
      where: {
        OR: [
          { userId: req.userId, friendId: targetUserId },
          { userId: targetUserId, friendId: req.userId },
        ],
        status: 'accepted',
      },
    });

    if (!friendship) {
      return res.status(403).json({ error: 'You must be friends to send a message.' });
    }

    // Create new DM room
    const room = await prisma.chatRoom.create({
      data: {
        type: 'dm',
        members: { create: [{ userId: req.userId }, { userId: targetUserId }] },
      },
    });

    res.status(201).json({ roomId: room.id, existing: false });
  } catch (err) { next(err); }
});

// Mark room as read
router.post('/rooms/:id/read', authenticate, async (req, res, next) => {
  try {
    await prisma.chatMember.update({
      where: { roomId_userId: { roomId: req.params.id, userId: req.userId } },
      data: { lastRead: new Date() },
    });
    res.json({ success: true });
  } catch (err) { next(err); }
});

module.exports = router;
