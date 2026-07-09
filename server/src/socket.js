const jwt = require('jsonwebtoken');

module.exports = function setupSocket(io, prisma) {
  // Authenticate socket connections
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.userId;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.userId;
    console.log(`⚡ User connected: ${userId}`);

    // Mark online
    await prisma.user.update({ where: { id: userId }, data: { isOnline: true, lastActive: new Date() } }).catch(() => {});

    // Join personal room for targeted notifications
    socket.join(`user:${userId}`);

    // Join user's city room for hyperlocal feed updates
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { city: true, state: true } }).catch(() => null);
    if (user) {
      socket.join(`city:${user.city}`);
      socket.join(`state:${user.state}`);
    }

    // Join all chat rooms user belongs to
    const memberships = await prisma.chatMember.findMany({ where: { userId }, select: { roomId: true } }).catch(() => []);
    memberships.forEach(m => socket.join(`room:${m.roomId}`));

    // Broadcast online status to city
    if (user) {
      socket.to(`city:${user.city}`).emit('user-online', { userId, isOnline: true });
    }

    // ─── CHAT EVENTS ────────────────────────────────────────────

    // Send message in real-time
    socket.on('send-message', async (data) => {
      try {
        const { roomId, content, type = 'text', mediaUrl } = data;

        // Verify membership
        const member = await prisma.chatMember.findUnique({
          where: { roomId_userId: { roomId, userId } },
        });
        if (!member) return socket.emit('error', { message: 'Not a member of this chat' });

        const message = await prisma.message.create({
          data: { roomId, senderId: userId, content, type, mediaUrl },
          include: { sender: { select: { id: true, username: true, displayName: true, avatar: true } } },
        });

        // Broadcast to room
        io.to(`room:${roomId}`).emit('new-message', message);

        // Send push notification to offline room members
        const roomMembers = await prisma.chatMember.findMany({
          where: { roomId, NOT: { userId } },
          select: { userId: true },
        });

        for (const m of roomMembers) {
          const memberSocket = [...io.sockets.sockets.values()].find(s => s.userId === m.userId);
          if (!memberSocket) {
            // User is offline — create notification
            await prisma.notification.create({
              data: {
                userId: m.userId,
                type: 'social',
                title: `New message from ${message.sender.displayName}`,
                body: content.substring(0, 80),
                data: JSON.stringify({ roomId }),
              },
            });
          }
        }
      } catch (err) {
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Typing indicator
    socket.on('typing-start', (data) => {
      socket.to(`room:${data.roomId}`).emit('typing', { userId, roomId: data.roomId, isTyping: true });
    });

    socket.on('typing-stop', (data) => {
      socket.to(`room:${data.roomId}`).emit('typing', { userId, roomId: data.roomId, isTyping: false });
    });

    // Mark messages as read
    socket.on('mark-read', async (data) => {
      try {
        await prisma.chatMember.update({
          where: { roomId_userId: { roomId: data.roomId, userId } },
          data: { lastRead: new Date() },
        });
        socket.to(`room:${data.roomId}`).emit('messages-read', { userId, roomId: data.roomId });
      } catch (err) { /* ignore */ }
    });

    // Join a new room (when joining a community or event)
    socket.on('join-room', (data) => {
      socket.join(`room:${data.roomId}`);
    });

    // ─── PRESENCE EVENTS ────────────────────────────────────────

    // Update mood/status in real-time
    socket.on('update-status', async (data) => {
      try {
        await prisma.user.update({ where: { id: userId }, data: { mood: data.mood, customStatus: data.customStatus } });
        if (user) socket.to(`city:${user.city}`).emit('user-status-update', { userId, ...data });
      } catch (err) { /* ignore */ }
    });

    // ─── CALL SIGNALING ──────────────────────────────────────────

    // Initiate a call — notify the callee
    socket.on('call-initiate', async (data) => {
      const { targetUserId, callType, callerInfo } = data;
      
      // Check if target user has any connected sockets
      const targetRoom = io.sockets.adapter.rooms.get(`user:${targetUserId}`);
      const targetOnline = targetRoom && targetRoom.size > 0;
      
      console.log(`📞 ${userId} calling ${targetUserId} (${callType}) — target ${targetOnline ? 'ONLINE' : 'OFFLINE'} (${targetRoom?.size || 0} sockets)`);
      
      if (!targetOnline) {
        // Notify caller that target is offline
        socket.emit('call-rejected', { rejectedBy: targetUserId, reason: 'offline' });
        return;
      }
      
      io.to(`user:${targetUserId}`).emit('incoming-call', {
        callerId: userId,
        callType,
        callerInfo,
      });
    });

    // Relay SDP offer from caller to callee
    socket.on('call-offer', (data) => {
      const { targetUserId, sdpOffer } = data;
      io.to(`user:${targetUserId}`).emit('call-offer', { callerId: userId, sdpOffer });
    });

    // Relay SDP answer from callee to caller
    socket.on('call-answer', (data) => {
      const { targetUserId, sdpAnswer } = data;
      io.to(`user:${targetUserId}`).emit('call-answer', { answererId: userId, sdpAnswer });
    });

    // Relay ICE candidates between peers
    socket.on('call-ice-candidate', (data) => {
      const { targetUserId, candidate } = data;
      io.to(`user:${targetUserId}`).emit('call-ice-candidate', { fromUserId: userId, candidate });
    });

    // Call rejected by callee
    socket.on('call-reject', (data) => {
      const { targetUserId } = data;
      io.to(`user:${targetUserId}`).emit('call-rejected', { rejectedBy: userId });
      console.log(`📞 ${userId} rejected call from ${targetUserId}`);
    });

    // Call ended by either party
    socket.on('call-end', (data) => {
      const { targetUserId } = data;
      io.to(`user:${targetUserId}`).emit('call-ended', { endedBy: userId });
      console.log(`📞 Call ended between ${userId} and ${targetUserId}`);
    });

    // ─── FEED EVENTS ────────────────────────────────────────────

    // Real-time post reactions
    socket.on('post-reaction', (data) => {
      if (user) io.to(`city:${user.city}`).emit('post-reaction', { postId: data.postId, userId, type: data.type });
    });

    // ─── DISCONNECT ─────────────────────────────────────────────

    socket.on('disconnect', async () => {
      console.log(`💤 User disconnected: ${userId}`);
      await prisma.user.update({ where: { id: userId }, data: { isOnline: false, lastActive: new Date() } }).catch(() => {});
      if (user) socket.to(`city:${user.city}`).emit('user-online', { userId, isOnline: false });
    });
  });
};
