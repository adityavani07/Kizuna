const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Dashboard stats
router.get('/stats', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const [userCount, postCount, eventCount, communityCount, reportCount] = await Promise.all([
      prisma.user.count(),
      prisma.post.count(),
      prisma.event.count(),
      prisma.community.count(),
      prisma.report.count({ where: { status: 'pending' } }),
    ]);
    res.json({ users: userCount, posts: postCount, events: eventCount, communities: communityCount, pendingReports: reportCount });
  } catch (err) { next(err); }
});

// Get pending reports
router.get('/reports', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const { status = 'pending' } = req.query;
    const reports = await prisma.report.findMany({
      where: { status },
      include: {
        reporter: { select: { id: true, username: true, displayName: true } },
        reportedUser: { select: { id: true, username: true, displayName: true, trustScore: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ reports });
  } catch (err) { next(err); }
});

// Resolve report
router.patch('/reports/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const { status, adminNotes, trustPenalty } = req.body;
    const report = await prisma.report.update({
      where: { id: req.params.id },
      data: { status, adminNotes },
    });

    // Apply trust penalty if resolved against user
    if (status === 'resolved' && trustPenalty && report.reportedUserId) {
      await prisma.user.update({
        where: { id: report.reportedUserId },
        data: { trustScore: { decrement: Math.abs(trustPenalty) } },
      });
      await prisma.trustLog.create({
        data: { userId: report.reportedUserId, scoreChange: -Math.abs(trustPenalty), reason: `Admin action: ${report.reason}` },
      });
    }

    res.json(report);
  } catch (err) { next(err); }
});

// Ban / verify user
router.patch('/users/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const { isVerified, trustScore, trustLevel } = req.body;
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: {
        ...(isVerified !== undefined && { isVerified }),
        ...(trustScore !== undefined && { trustScore }),
        ...(trustLevel && { trustLevel }),
      },
    });
    res.json(user);
  } catch (err) { next(err); }
});

// City analytics
router.get('/analytics/cities', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const cities = await prisma.user.groupBy({ by: ['city'], _count: true, orderBy: { _count: { city: 'desc' } }, take: 20 });
    res.json({ cities: cities.map(c => ({ city: c.city, users: c._count })) });
  } catch (err) { next(err); }
});

module.exports = router;
