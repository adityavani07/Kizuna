const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { validate, createCommunitySchema } = require('../middleware/validate');

const router = express.Router();
const prisma = new PrismaClient();

// List communities
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { city, category, q, page = 1, limit = 20 } = req.query;
    const where = {};
    if (city) where.city = city;
    if (category) where.category = category;
    if (q) where.name = { contains: q };

    const communities = await prisma.community.findMany({
      where,
      include: {
        owner: { select: { id: true, username: true, displayName: true, avatar: true } },
        _count: { select: { members: true } },
        ...(req.userId ? {
          members: { where: { userId: req.userId }, select: { id: true }, take: 1 },
        } : {}),
      },
      orderBy: { createdAt: 'desc' },
      skip: (parseInt(page) - 1) * parseInt(limit),
      take: parseInt(limit),
    });

    const formatted = communities.map(c => ({
      ...c,
      memberCount: c._count.members,
      isJoined: req.userId ? (c.members?.length > 0) : false,
      _count: undefined,
      members: undefined,
    }));

    res.json({ communities: formatted });
  } catch (err) { next(err); }
});

// Get single community with members
router.get('/:id', async (req, res, next) => {
  try {
    const community = await prisma.community.findUnique({
      where: { id: req.params.id },
      include: {
        owner: { select: { id: true, username: true, displayName: true, avatar: true, isVerified: true } },
        members: {
          include: { user: { select: { id: true, username: true, displayName: true, avatar: true, isOnline: true } } },
          take: 50,
        },
        _count: { select: { members: true } },
      },
    });
    if (!community) return res.status(404).json({ error: 'Community not found' });
    res.json({ ...community, memberCount: community._count.members });
  } catch (err) { next(err); }
});

// Create community
router.post('/', authenticate, validate(createCommunitySchema), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId }, select: { city: true, state: true } });

    const community = await prisma.community.create({
      data: {
        ...req.body,
        ownerId: req.userId,
        city: user.city,
        state: user.state,
      },
    });

    // Owner auto-joins
    await prisma.communityMember.create({ data: { communityId: community.id, userId: req.userId, role: 'owner' } });

    // Create community chat room
    await prisma.chatRoom.create({
      data: { type: 'community', name: community.name, communityId: community.id, members: { create: { userId: req.userId } } },
    });

    // Trust boost
    await prisma.user.update({ where: { id: req.userId }, data: { trustScore: { increment: 5 } } });
    await prisma.trustLog.create({ data: { userId: req.userId, scoreChange: 5, reason: 'Created a community' } });

    res.status(201).json(community);
  } catch (err) { next(err); }
});

// Join community
router.post('/:id/join', authenticate, async (req, res, next) => {
  try {
    const existing = await prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId: req.params.id, userId: req.userId } },
    });

    if (existing) {
      // Leave
      if (existing.role === 'owner') return res.status(400).json({ error: 'Owner cannot leave. Transfer ownership first.' });
      await prisma.communityMember.delete({ where: { id: existing.id } });

      // Remove from community chat
      const chatRoom = await prisma.chatRoom.findUnique({ where: { communityId: req.params.id } });
      if (chatRoom) {
        await prisma.chatMember.deleteMany({ where: { roomId: chatRoom.id, userId: req.userId } });
      }

      res.json({ joined: false });
    } else {
      // Join
      await prisma.communityMember.create({ data: { communityId: req.params.id, userId: req.userId } });

      // Join community chat
      const chatRoom = await prisma.chatRoom.findUnique({ where: { communityId: req.params.id } });
      if (chatRoom) {
        await prisma.chatMember.upsert({
          where: { roomId_userId: { roomId: chatRoom.id, userId: req.userId } },
          create: { roomId: chatRoom.id, userId: req.userId },
          update: {},
        });
      }

      // Trust boost
      await prisma.user.update({ where: { id: req.userId }, data: { trustScore: { increment: 1 } } });

      res.json({ joined: true });
    }
  } catch (err) { next(err); }
});

// Update community (owner/admin only)
router.patch('/:id', authenticate, async (req, res, next) => {
  try {
    const membership = await prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId: req.params.id, userId: req.userId } },
    });
    if (!membership || !['owner', 'admin'].includes(membership.role)) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const { name, description, category, color } = req.body;
    const community = await prisma.community.update({
      where: { id: req.params.id },
      data: { ...(name && { name }), ...(description !== undefined && { description }), ...(category && { category }), ...(color && { color }) },
    });
    res.json(community);
  } catch (err) { next(err); }
});

// Delete community (owner only)
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const community = await prisma.community.findUnique({ where: { id: req.params.id } });
    if (!community) return res.status(404).json({ error: 'Community not found' });
    if (community.ownerId !== req.userId) return res.status(403).json({ error: 'Not authorized' });

    await prisma.community.delete({ where: { id: req.params.id } });
    res.json({ message: 'Community deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
