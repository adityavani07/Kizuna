import { create } from 'zustand';
import api from './api';
import socket from './socket';

export const useAppStore = create((set, get) => ({
  // ─── AUTH STATE ────────────────────────────────────────────
  user: null,
  isAuthenticated: false,
  authLoading: true,

  // ─── UI STATE ─────────────────────────────────────────────
  selectedCity: 'Surat',
  selectedTab: 'home',

  // ─── DATA STATE ───────────────────────────────────────────
  posts: [],
  postsLoading: false,
  events: [],
  eventsLoading: false,
  communities: [],
  communitiesLoading: false,
  chatRooms: [],
  chatLoading: false,
  activeRoom: null,
  messages: [],
  messagesLoading: false,
  notifications: [],
  unreadCount: 0,
  notifLoading: false,
  nearbyUsers: [],
  usersLoading: false,

  // ─── AUTH ACTIONS ─────────────────────────────────────────
  login: async (identifier, password) => {
    const result = await api.login(identifier, password);
    set({ user: result.user, isAuthenticated: true, authLoading: false, selectedCity: result.user.city || 'Surat' });
    socket.connect(api.token);
    return result;
  },

  register: async (data) => {
    const result = await api.register(data);
    set({ user: result.user, isAuthenticated: true, authLoading: false, selectedCity: result.user.city || 'Surat' });
    socket.connect(api.token);
    return result;
  },

  logout: async () => {
    await api.logout();
    socket.disconnect();
    set({ user: null, isAuthenticated: false, posts: [], events: [], communities: [], chatRooms: [], notifications: [], unreadCount: 0 });
  },

  loadUser: async () => {
    if (!api.token) {
      set({ authLoading: false });
      return;
    }
    try {
      const user = await api.getMe();
      set({ user, isAuthenticated: true, authLoading: false, selectedCity: user.city || 'Surat' });
      socket.connect(api.token);
    } catch {
      api.clearTokens();
      set({ user: null, isAuthenticated: false, authLoading: false });
    }
  },

  updateProfile: async (data) => {
    const user = await api.updateProfile(data);
    set({ user });
    return user;
  },

  uploadAvatar: async (file) => {
    const result = await api.uploadAvatar(file);
    set(s => ({ user: { ...s.user, avatar: result.avatar } }));
    return result;
  },

  uploadBanner: async (file) => {
    const result = await api.uploadBanner(file);
    set(s => ({ user: { ...s.user, banner: result.banner } }));
    return result;
  },

  // ─── CITY ─────────────────────────────────────────────────
  setSelectedCity: (city) => {
    set({ selectedCity: city });
    get().fetchPosts(city);
    get().fetchEvents(city);
  },
  setSelectedTab: (tab) => set({ selectedTab: tab }),

  // ─── POSTS ────────────────────────────────────────────────
  fetchPosts: async (city, type) => {
    set({ postsLoading: true });
    try {
      const params = {};
      if (city && city !== 'All') params.city = city;
      if (type && type !== 'all') params.type = type;
      const result = await api.getFeed(params);
      set({ posts: result.posts || [], postsLoading: false });
    } catch {
      set({ postsLoading: false });
    }
  },

  createPost: async (data) => {
    const post = await api.createPost(data);
    set(s => ({ posts: [post, ...s.posts] }));
    return post;
  },

  editPost: async (postId, data) => {
    const updated = await api.editPost(postId, data);
    set(s => ({
      posts: s.posts.map(p => p.id === postId ? { ...p, ...updated } : p),
    }));
    return updated;
  },

  toggleLike: async (postId) => {
    // Optimistic update
    set(s => ({
      posts: s.posts.map(p => p.id === postId ? { ...p, isLiked: !p.isLiked, likesCount: p.likesCount + (p.isLiked ? -1 : 1) } : p),
    }));
    try {
      await api.toggleLike(postId);
    } catch {
      // Revert on error
      set(s => ({
        posts: s.posts.map(p => p.id === postId ? { ...p, isLiked: !p.isLiked, likesCount: p.likesCount + (p.isLiked ? -1 : 1) } : p),
      }));
    }
  },

  addComment: async (postId, content, parentId) => {
    const comment = await api.addComment(postId, content, parentId);
    set(s => ({
      posts: s.posts.map(p => p.id === postId ? { ...p, commentsCount: (p.commentsCount || 0) + 1 } : p),
    }));
    return comment;
  },

  deletePost: async (postId) => {
    await api.deletePost(postId);
    set(s => ({ posts: s.posts.filter(p => p.id !== postId) }));
  },

  // ─── EVENTS ───────────────────────────────────────────────
  fetchEvents: async (city, category) => {
    set({ eventsLoading: true });
    try {
      const params = {};
      if (city && city !== 'All') params.city = city;
      if (category && category !== 'All') params.category = category;
      const result = await api.getEvents(params);
      set({ events: result.events || [], eventsLoading: false });
    } catch {
      set({ eventsLoading: false });
    }
  },

  createEvent: async (data) => {
    const event = await api.createEvent(data);
    set(s => ({ events: [event, ...s.events] }));
    return event;
  },

  toggleRsvp: async (eventId) => {
    const result = await api.toggleRsvp(eventId);
    set(s => ({
      events: s.events.map(e => e.id === eventId ? {
        ...e,
        currentParticipants: e.currentParticipants + (result.rsvp ? 1 : -1),
        isRsvped: result.rsvp,
      } : e),
    }));
    return result;
  },

  // ─── COMMUNITIES ──────────────────────────────────────────
  fetchCommunities: async (city) => {
    set({ communitiesLoading: true });
    try {
      const params = {};
      if (city && city !== 'All') params.city = city;
      const result = await api.getCommunities(params);
      set({ communities: result.communities || [], communitiesLoading: false });
    } catch {
      set({ communitiesLoading: false });
    }
  },

  createCommunity: async (data) => {
    const community = await api.createCommunity(data);
    set(s => ({ communities: [community, ...s.communities] }));
    return community;
  },

  toggleJoin: async (communityId) => {
    const result = await api.toggleJoin(communityId);
    set(s => ({
      communities: s.communities.map(c => c.id === communityId ? {
        ...c,
        memberCount: (c.memberCount || 0) + (result.joined ? 1 : -1),
        isJoined: result.joined,
      } : c),
    }));
    return result;
  },

  // ─── CHAT ─────────────────────────────────────────────────
  fetchChatRooms: async () => {
    set({ chatLoading: true });
    try {
      const result = await api.getChatRooms();
      set({ chatRooms: result.rooms || [], chatLoading: false });
    } catch {
      set({ chatLoading: false });
    }
  },

  setActiveRoom: (roomId) => set(s => ({ 
    activeRoom: roomId,
    chatRooms: s.chatRooms.map(r => r.id === roomId ? { ...r, unreadCount: 0 } : r)
  })),

  fetchMessages: async (roomId) => {
    set({ messagesLoading: true });
    try {
      const result = await api.getMessages(roomId);
      set({ messages: result.messages || [], messagesLoading: false });
    } catch {
      set({ messagesLoading: false });
    }
  },

  sendMessage: async (roomId, content) => {
    socket.sendMessage(roomId, content);
  },

  updateRoomLastRead: (roomId, lastReadTime) => {
    set(s => ({
      chatRooms: s.chatRooms.map(r => r.id === roomId ? { ...r, partnerLastRead: lastReadTime } : r)
    }));
  },

  addMessage: (message, isActiveRoom = true) => {
    set(s => {
      let newMessages = s.messages;
      // Only append to messages list if we're actively looking at this room
      if (isActiveRoom && !s.messages.find(m => m.id === message.id)) {
        newMessages = [...s.messages, message];
      }

      let newNotifications = s.notifications;
      let newUnreadCount = s.unreadCount;

      // Update chatRooms list (bump to top, update lastMessage)
      let newRooms = s.chatRooms.map(r => {
        if (r.id === message.roomId) {
          const isUnread = !isActiveRoom && message.senderId !== s.user?.id;
          
          // Generate an in-app notification if it's unread
          if (isUnread) {
            newUnreadCount++;
            newNotifications = [
              {
                id: `local-${Date.now()}`,
                type: 'social',
                title: `New message from ${message.sender?.displayName || 'someone'}`,
                body: message.content,
                createdAt: new Date().toISOString(),
                read: false,
                data: JSON.stringify({ roomId: r.id })
              },
              ...newNotifications
            ];
          }

          return { 
            ...r, 
            lastMessage: { content: message.content, senderId: message.senderId, createdAt: message.createdAt },
            unreadCount: isUnread ? (r.unreadCount || 0) + 1 : r.unreadCount
          };
        }
        return r;
      });

      // Sort rooms by last message time
      newRooms.sort((a, b) => {
        const timeA = a.lastMessage?.createdAt || new Date(0);
        const timeB = b.lastMessage?.createdAt || new Date(0);
        return new Date(timeB) - new Date(timeA);
      });

      return { messages: newMessages, chatRooms: newRooms, notifications: newNotifications, unreadCount: newUnreadCount };
    });
  },

  createDm: async (targetUserId) => {
    const result = await api.createDm(targetUserId);
    if (!result.existing) {
      get().fetchChatRooms();
    }
    return result;
  },

  // ─── NOTIFICATIONS ────────────────────────────────────────
  fetchNotifications: async () => {
    set({ notifLoading: true });
    try {
      const result = await api.getNotifications();
      set({ notifications: result.notifications || [], unreadCount: result.unreadCount || 0, notifLoading: false });
    } catch {
      set({ notifLoading: false });
    }
  },

  markNotificationRead: async (id) => {
    set(s => ({
      notifications: s.notifications.map(n => n.id === id ? { ...n, read: true } : n),
      unreadCount: Math.max(0, s.unreadCount - 1),
    }));
    await api.markNotificationRead(id).catch(() => {});
  },

  markAllRead: async () => {
    set(s => ({
      notifications: s.notifications.map(n => ({ ...n, read: true })),
      unreadCount: 0,
    }));
    await api.markAllRead().catch(() => {});
  },

  // ─── USERS ────────────────────────────────────────────────
  fetchNearbyUsers: async (city, q) => {
    set({ usersLoading: true });
    try {
      const params = {};
      if (city) params.city = city;
      if (q) params.q = q;
      const result = await api.searchUsers(params);
      set({ nearbyUsers: result.users || [], usersLoading: false });
    } catch {
      set({ usersLoading: false });
    }
  },
}));
