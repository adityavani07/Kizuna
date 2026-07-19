// KIZUNA Socket.IO Client — real-time connections
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || (import.meta.env.PROD ? window.location.origin : 'http://localhost:3001');

class SocketClient {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
  }

  connect(token) {
    if (this.socket?.connected) return;

    this.socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    this.socket.on('connect', () => {
      console.log('🔌 Socket connected');
    });

    this.socket.on('disconnect', (reason) => {
      console.log(`🔌 Socket disconnected: ${reason}`);
    });

    this.socket.on('connect_error', (err) => {
      console.error('🔌 Socket error:', err.message);
    });

    // Re-register all persistent listeners
    this.listeners.forEach((callbacks, event) => {
      callbacks.forEach(cb => this.socket.on(event, cb));
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  // Register a persistent listener (survives reconnects)
  on(event, callback) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(callback);
    if (this.socket) this.socket.on(event, callback);
    return () => this.off(event, callback);
  }

  off(event, callback) {
    this.listeners.get(event)?.delete(callback);
    if (this.socket) this.socket.off(event, callback);
  }

  emit(event, data) {
    if (this.socket?.connected) {
      this.socket.emit(event, data);
    } else {
      console.warn(`⚠️ Socket not connected — dropped event: ${event}`, data);
    }
  }

  // ─── CHAT ─────────────────────────────────────────────────

  sendMessage(roomId, content, type = 'text', mediaUrl = null) {
    this.emit('send-message', { roomId, content, type, mediaUrl });
  }

  startTyping(roomId) { this.emit('typing-start', { roomId }); }
  stopTyping(roomId) { this.emit('typing-stop', { roomId }); }
  markRead(roomId) { this.emit('mark-read', { roomId }); }
  joinRoom(roomId) { this.emit('join-room', { roomId }); }

  // ─── PRESENCE ─────────────────────────────────────────────

  updateStatus(mood, customStatus) {
    this.emit('update-status', { mood, customStatus });
  }

  // ─── FEED ─────────────────────────────────────────────────

  postReaction(postId, type) {
    this.emit('post-reaction', { postId, type });
  }

  // ─── LISTENERS ────────────────────────────────────────────

  onNewMessage(cb) { return this.on('new-message', cb); }
  onMessagesRead(cb) { return this.on('messages-read', cb); }
  onNewPost(cb) { return this.on('new-post', cb); }
  onNewEvent(cb) { return this.on('new-event', cb); }
  onNotification(cb) { return this.on('notification', cb); }
  onTyping(cb) { return this.on('typing', cb); }
  onUserOnline(cb) { return this.on('user-online', cb); }
  onUserStatus(cb) { return this.on('user-status-update', cb); }
  onMessagesRead(cb) { return this.on('messages-read', cb); }
  onPostReaction(cb) { return this.on('post-reaction', cb); }

  // ─── CALLING ─────────────────────────────────────────────

  initiateCall(targetUserId, callType, callerInfo) {
    this.emit('call-initiate', { targetUserId, callType, callerInfo });
  }

  sendCallOffer(targetUserId, sdpOffer) {
    this.emit('call-offer', { targetUserId, sdpOffer });
  }

  sendCallAnswer(targetUserId, sdpAnswer) {
    this.emit('call-answer', { targetUserId, sdpAnswer });
  }

  sendIceCandidate(targetUserId, candidate) {
    this.emit('call-ice-candidate', { targetUserId, candidate });
  }

  rejectCall(targetUserId) {
    this.emit('call-reject', { targetUserId });
  }

  endCall(targetUserId) {
    this.emit('call-end', { targetUserId });
  }

  // Call listeners
  onIncomingCall(cb) { return this.on('incoming-call', cb); }
  onCallOffer(cb) { return this.on('call-offer', cb); }
  onCallAnswer(cb) { return this.on('call-answer', cb); }
  onIceCandidate(cb) { return this.on('call-ice-candidate', cb); }
  onCallRejected(cb) { return this.on('call-rejected', cb); }
  onCallEnded(cb) { return this.on('call-ended', cb); }
}

export const socket = new SocketClient();
export default socket;
