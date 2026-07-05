const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { validate, createPostSchema } = require('../middleware/validate');

const router = express.Router();
const prisma = new PrismaClient();

// Helper to safely parse JSON strings from SQLite
function parseJson(val, fallback = []) {
  if (Array.isArray(val) || (typeof val === 'object' && val !== null)) return val;
  try { return JSON.parse(val); } catch { return fallback; }
}

// Get city feed — THE CORE FEATURE: only same-city posts
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { city, area, state, type, page = 1, limit = 20 } = req.query;
    const where = {};

    // Hyperlocal filtering — most important feature
    if (city) where.city = city;
    else if (state) where.state = state;

    if (area) where.area = area;
    if (type) where.type = type;

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        include: {
          user: {
            select: {
              id: true, username: true, displayName: true, avatar: true,
              city: true, area: true, isVerified: true, trustScore: true,
              trustLevel: true, isOnline: true,
            },
          },
          _count: { select: { likes: true, comments: true } },
          ...(req.userId ? {
            likes: { where: { userId: req.userId }, select: { id: true } },
          } : {}),
        },
        orderBy: { createdAt: 'desc' },
        skip: (parseInt(page) - 1) * parseInt(limit),
        take: parseInt(limit),
      }),
      prisma.post.count({ where }),
    ]);

    const formatted = posts.map(p => ({
      ...p,
      tags: parseJson(p.tags, []),
      mediaUrls: parseJson(p.mediaUrls, []),
      likesCount: p._count.likes,
      commentsCount: p._count.comments,
      isLiked: req.userId ? p.likes?.length > 0 : false,
      _count: undefined,
      likes: undefined,
    }));

    res.json({ posts: formatted, total, page: parseInt(page), totalPages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// Get single post
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const post = await prisma.post.findUnique({
      where: { id: req.params.id },
      include: {
        user: {
          select: {
            id: true, username: true, displayName: true, avatar: true,
            city: true, area: true, isVerified: true, trustScore: true, trustLevel: true,
          },
        },
        comments: {
          include: { user: { select: { id: true, username: true, displayName: true, avatar: true } } },
          orderBy: { createdAt: 'asc' },
          take: 50,
        },
        _count: { select: { likes: true, comments: true } },
      },
    });
    if (!post) return res.status(404).json({ error: 'Post not found' });
    res.json({ ...post, likesCount: post._count.likes, commentsCount: post._count.comments });
  } catch (err) { next(err); }
});

// Create post
router.post('/', authenticate, validate(createPostSchema), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId }, select: { city: true, area: true, state: true } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const post = await prisma.post.create({
      data: {
        type: req.body.type,
        content: req.body.content,
        visibility: req.body.visibility || 'city',
        tags: JSON.stringify(req.body.tags || []),
        mediaUrls: JSON.stringify(req.body.mediaUrls || []),
        userId: req.userId,
        city: user.city,
        area: user.area,
        state: user.state,
        eventTime: req.body.eventTime ? new Date(req.body.eventTime) : null,
      },
      include: {
        user: { select: { id: true, username: true, displayName: true, avatar: true, city: true, isVerified: true, trustLevel: true } },
      },
    });

    // Notify city users via Socket.IO
    const io = req.app.get('io');
    if (io) {
      io.to(`city:${user.city}`).emit('new-post', post);
    }

    // Award trust points for posting
    await prisma.user.update({ where: { id: req.userId }, data: { trustScore: { increment: 1 } } });
    await prisma.trustLog.create({ data: { userId: req.userId, scoreChange: 1, reason: 'Created a post' } });

    res.status(201).json(post);
  } catch (err) { next(err); }
});

// Like / unlike post
router.post('/:id/like', authenticate, async (req, res, next) => {
  try {
    const existing = await prisma.postLike.findUnique({
      where: { postId_userId: { postId: req.params.id, userId: req.userId } },
    });

    if (existing) {
      await prisma.postLike.delete({ where: { id: existing.id } });
      res.json({ liked: false });
    } else {
      await prisma.postLike.create({ data: { postId: req.params.id, userId: req.userId } });

      // Notify post author
      const post = await prisma.post.findUnique({ where: { id: req.params.id }, select: { userId: true } });
      if (post && post.userId !== req.userId) {
        const liker = await prisma.user.findUnique({ where: { id: req.userId }, select: { displayName: true } });
        await prisma.notification.create({
          data: {
            userId: post.userId,
            type: 'social',
            title: `${liker.displayName} liked your post`,
            body: 'Your post got a new like!',
          },
        });
        const io = req.app.get('io');
        if (io) io.to(`user:${post.userId}`).emit('notification', { type: 'like' });
      }
      res.json({ liked: true });
    }
  } catch (err) { next(err); }
});

// Edit post (owner only)
router.patch('/:id', authenticate, async (req, res, next) => {
  try {
    const post = await prisma.post.findUnique({ where: { id: req.params.id } });
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (post.userId !== req.userId) return res.status(403).json({ error: 'Not authorized' });

    const updates = {};
    if (req.body.content) updates.content = req.body.content;
    if (req.body.type) updates.type = req.body.type;
    if (req.body.tags) updates.tags = JSON.stringify(req.body.tags);

    const updated = await prisma.post.update({
      where: { id: req.params.id },
      data: updates,
      include: {
        user: { select: { id: true, username: true, displayName: true, avatar: true, city: true, isVerified: true, trustLevel: true } },
        _count: { select: { likes: true, comments: true } },
      },
    });

    res.json({
      ...updated,
      tags: parseJson(updated.tags, []),
      mediaUrls: parseJson(updated.mediaUrls, []),
      likesCount: updated._count.likes,
      commentsCount: updated._count.comments,
      _count: undefined,
    });
  } catch (err) { next(err); }
});

// Comment on post (supports replies via parentId)
router.post('/:id/comment', authenticate, async (req, res, next) => {
  try {
    const { content, parentId } = req.body;
    if (!content || content.length > 500) return res.status(400).json({ error: 'Comment must be 1-500 chars' });

    // If replying, verify parent comment exists
    if (parentId) {
      const parent = await prisma.postComment.findUnique({ where: { id: parentId } });
      if (!parent) return res.status(404).json({ error: 'Parent comment not found' });
    }

    const comment = await prisma.postComment.create({
      data: { postId: req.params.id, userId: req.userId, content, parentId: parentId || null },
      include: {
        user: { select: { id: true, username: true, displayName: true, avatar: true } },
        _count: { select: { likes: true, replies: true } },
      },
    });

    const io = req.app.get('io');

    // Notify post author about new comment
    const post = await prisma.post.findUnique({ where: { id: req.params.id }, select: { userId: true } });
    if (post && post.userId !== req.userId && !parentId) {
      await prisma.notification.create({
        data: {
          userId: post.userId,
          type: 'social',
          title: `${comment.user.displayName} commented on your post`,
          body: content.substring(0, 80),
          data: JSON.stringify({ postId: req.params.id }),
        },
      });
      if (io) io.to(`user:${post.userId}`).emit('notification', { type: 'comment' });
    }

    // Notify parent comment author about reply
    if (parentId) {
      const parent = await prisma.postComment.findUnique({ where: { id: parentId }, select: { userId: true } });
      if (parent && parent.userId !== req.userId) {
        await prisma.notification.create({
          data: {
            userId: parent.userId,
            type: 'social',
            title: `${comment.user.displayName} replied to your comment`,
            body: content.substring(0, 80),
            data: JSON.stringify({ postId: req.params.id, commentId: parentId }),
          },
        });
        if (io) io.to(`user:${parent.userId}`).emit('notification', { type: 'reply' });
      }
    }

    res.status(201).json({
      ...comment,
      likesCount: comment._count.likes,
      repliesCount: comment._count.replies,
      isLiked: false,
      _count: undefined,
    });
  } catch (err) { next(err); }
});

// Get comments for a post (with replies + likes)
router.get('/:id/comments', optionalAuth, async (req, res, next) => {
  try {
    const comments = await prisma.postComment.findMany({
      where: { postId: req.params.id, parentId: null }, // Only top-level
      include: {
        user: { select: { id: true, username: true, displayName: true, avatar: true, trustLevel: true } },
        _count: { select: { likes: true, replies: true } },
        ...(req.userId ? {
          likes: { where: { userId: req.userId }, select: { id: true }, take: 1 },
        } : {}),
        replies: {
          include: {
            user: { select: { id: true, username: true, displayName: true, avatar: true } },
            _count: { select: { likes: true } },
            ...(req.userId ? {
              likes: { where: { userId: req.userId }, select: { id: true }, take: 1 },
            } : {}),
          },
          orderBy: { createdAt: 'asc' },
          take: 20,
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const formatted = comments.map(c => ({
      ...c,
      likesCount: c._count.likes,
      repliesCount: c._count.replies,
      isLiked: req.userId ? (c.likes?.length > 0) : false,
      _count: undefined,
      likes: undefined,
      replies: c.replies.map(r => ({
        ...r,
        likesCount: r._count.likes,
        isLiked: req.userId ? (r.likes?.length > 0) : false,
        _count: undefined,
        likes: undefined,
      })),
    }));

    res.json({ comments: formatted });
  } catch (err) { next(err); }
});

// Like / unlike a comment
router.post('/comments/:id/like', authenticate, async (req, res, next) => {
  try {
    const existing = await prisma.commentLike.findUnique({
      where: { commentId_userId: { commentId: req.params.id, userId: req.userId } },
    });

    if (existing) {
      await prisma.commentLike.delete({ where: { id: existing.id } });
      res.json({ liked: false });
    } else {
      const type = req.body.type || 'like';
      await prisma.commentLike.create({ data: { commentId: req.params.id, userId: req.userId, type } });

      // Notify comment author
      const comment = await prisma.postComment.findUnique({ where: { id: req.params.id }, select: { userId: true, postId: true } });
      if (comment && comment.userId !== req.userId) {
        const liker = await prisma.user.findUnique({ where: { id: req.userId }, select: { displayName: true } });
        await prisma.notification.create({
          data: {
            userId: comment.userId,
            type: 'social',
            title: `${liker.displayName} reacted to your comment`,
            body: 'Your comment got a reaction!',
            data: JSON.stringify({ postId: comment.postId }),
          },
        });
        const io = req.app.get('io');
        if (io) io.to(`user:${comment.userId}`).emit('notification', { type: 'comment-like' });
      }
      res.json({ liked: true });
    }
  } catch (err) { next(err); }
});

// Delete comment (owner only)
router.delete('/comments/:id', authenticate, async (req, res, next) => {
  try {
    const comment = await prisma.postComment.findUnique({ where: { id: req.params.id } });
    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    if (comment.userId !== req.userId) return res.status(403).json({ error: 'Not authorized' });

    await prisma.postComment.delete({ where: { id: req.params.id } });
    res.json({ message: 'Comment deleted' });
  } catch (err) { next(err); }
});

// Delete post
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const post = await prisma.post.findUnique({ where: { id: req.params.id } });
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (post.userId !== req.userId) return res.status(403).json({ error: 'Not authorized' });

    await prisma.post.delete({ where: { id: req.params.id } });
    res.json({ message: 'Post deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
