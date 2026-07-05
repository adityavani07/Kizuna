const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { validate, createEventSchema } = require('../middleware/validate');

const router = express.Router();
const prisma = new PrismaClient();

// Get events by city
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { city, category, status = 'upcoming', page = 1, limit = 20 } = req.query;
    const where = { status };
    if (city) where.city = city;
    if (category) where.category = category;

    const events = await prisma.event.findMany({
      where,
      include: {
        organizer: { select: { id: true, username: true, displayName: true, avatar: true, isVerified: true } },
        _count: { select: { rsvps: true } },
        ...(req.userId ? {
          rsvps: { where: { userId: req.userId }, select: { id: true }, take: 1 },
        } : {}),
      },
      orderBy: { startTime: 'asc' },
      skip: (parseInt(page) - 1) * parseInt(limit),
      take: parseInt(limit),
    });

    const formatted = events.map(e => ({
      ...e,
      currentParticipants: e._count.rsvps,
      isRsvped: req.userId ? (e.rsvps?.length > 0) : false,
      _count: undefined,
      rsvps: undefined,
    }));

    res.json({ events: formatted });
  } catch (err) { next(err); }
});

// Get single event
router.get('/:id', async (req, res, next) => {
  try {
    const event = await prisma.event.findUnique({
      where: { id: req.params.id },
      include: {
        organizer: { select: { id: true, username: true, displayName: true, avatar: true, isVerified: true, trustLevel: true } },
        rsvps: { include: { user: { select: { id: true, username: true, displayName: true, avatar: true } } }, take: 50 },
        _count: { select: { rsvps: true } },
      },
    });
    if (!event) return res.status(404).json({ error: 'Event not found' });
    res.json({ ...event, currentParticipants: event._count.rsvps });
  } catch (err) { next(err); }
});

// Create event
router.post('/', authenticate, validate(createEventSchema), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId }, select: { city: true, area: true, state: true } });

    const event = await prisma.event.create({
      data: {
        ...req.body,
        organizerId: req.userId,
        city: user.city,
        area: user.area,
        state: user.state,
        startTime: new Date(req.body.startTime),
        endTime: req.body.endTime ? new Date(req.body.endTime) : null,
      },
      include: { organizer: { select: { id: true, username: true, displayName: true, avatar: true } } },
    });

    // Auto-RSVP the organizer
    await prisma.eventRsvp.create({ data: { eventId: event.id, userId: req.userId, status: 'going' } });

    // Create event chat room
    const chatRoom = await prisma.chatRoom.create({
      data: { type: 'event', name: event.title, eventId: event.id },
    });
    await prisma.chatMember.create({ data: { roomId: chatRoom.id, userId: req.userId } });

    // Notify city users
    const io = req.app.get('io');
    if (io) io.to(`city:${user.city}`).emit('new-event', event);

    // Trust boost
    await prisma.user.update({ where: { id: req.userId }, data: { trustScore: { increment: 3 } } });
    await prisma.trustLog.create({ data: { userId: req.userId, scoreChange: 3, reason: 'Created an event' } });

    res.status(201).json(event);
  } catch (err) { next(err); }
});

// RSVP to event
router.post('/:id/rsvp', authenticate, async (req, res, next) => {
  try {
    const event = await prisma.event.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { rsvps: true } } },
    });
    if (!event) return res.status(404).json({ error: 'Event not found' });
    if (event.maxParticipants && event._count.rsvps >= event.maxParticipants) {
      return res.status(400).json({ error: 'Event is full' });
    }

    const existing = await prisma.eventRsvp.findUnique({
      where: { eventId_userId: { eventId: req.params.id, userId: req.userId } },
    });

    if (existing) {
      // Toggle RSVP
      await prisma.eventRsvp.delete({ where: { id: existing.id } });
      res.json({ rsvp: false });
    } else {
      await prisma.eventRsvp.create({ data: { eventId: req.params.id, userId: req.userId, status: req.body.status || 'going' } });

      // Add to event chat
      const chatRoom = await prisma.chatRoom.findUnique({ where: { eventId: req.params.id } });
      if (chatRoom) {
        await prisma.chatMember.upsert({
          where: { roomId_userId: { roomId: chatRoom.id, userId: req.userId } },
          create: { roomId: chatRoom.id, userId: req.userId },
          update: {},
        });
      }

      // Notify organizer
      const rsvper = await prisma.user.findUnique({ where: { id: req.userId }, select: { displayName: true } });
      await prisma.notification.create({
        data: {
          userId: event.organizerId,
          type: 'event',
          title: `${rsvper.displayName} is going to ${event.title}`,
          body: 'New RSVP for your event!',
        },
      });

      res.json({ rsvp: true });
    }
  } catch (err) { next(err); }
});

// Delete event (organizer only)
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const event = await prisma.event.findUnique({ where: { id: req.params.id } });
    if (!event) return res.status(404).json({ error: 'Event not found' });
    if (event.organizerId !== req.userId) return res.status(403).json({ error: 'Not authorized' });

    await prisma.event.delete({ where: { id: req.params.id } });
    res.json({ message: 'Event deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
