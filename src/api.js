const API_BASE = import.meta.env.VITE_API_URL || '/api';

class ApiClient {
  constructor() {
    this.base = API_BASE;
    this.token = localStorage.getItem('kizuna_token');
    this.refreshToken = localStorage.getItem('kizuna_refresh_token');
  }

  setTokens(accessToken, refreshToken) {
    this.token = accessToken;
    this.refreshToken = refreshToken;
    localStorage.setItem('kizuna_token', accessToken);
    if (refreshToken) localStorage.setItem('kizuna_refresh_token', refreshToken);
  }

  clearTokens() {
    this.token = null;
    this.refreshToken = null;
    localStorage.removeItem('kizuna_token');
    localStorage.removeItem('kizuna_refresh_token');
  }

  async request(path, options = {}) {
    const { method = 'GET', body, auth = true } = options;
    const headers = { 'Content-Type': 'application/json' };
    if (auth && this.token) headers['Authorization'] = `Bearer ${this.token}`;

    const config = { method, headers };
    if (body) config.body = JSON.stringify(body);

    let res = await fetch(`${this.base}${path}`, config);

    // Auto-refresh on 401
    if (res.status === 401 && this.refreshToken) {
      const refreshed = await this._refreshAccessToken();
      if (refreshed) {
        headers['Authorization'] = `Bearer ${this.token}`;
        res = await fetch(`${this.base}${path}`, { ...config, headers });
      }
    }

    if (!res.ok) {
      const error = await res.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(error.error || `HTTP ${res.status}`);
    }

    return res.json();
  }

  async _refreshAccessToken() {
    try {
      const res = await fetch(`${this.base}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.refreshToken }),
      });
      if (!res.ok) { this.clearTokens(); return false; }
      const data = await res.json();
      this.setTokens(data.accessToken, data.refreshToken);
      return true;
    } catch { this.clearTokens(); return false; }
  }

  // ─── AUTH ─────────────────────────────────────────────────
  async register(data) {
    const result = await this.request('/auth/register', { method: 'POST', body: data, auth: false });
    this.setTokens(result.accessToken, result.refreshToken);
    return result;
  }

  async login(identifier, password) {
    const result = await this.request('/auth/login', { method: 'POST', body: { identifier, password }, auth: false });
    this.setTokens(result.accessToken, result.refreshToken);
    return result;
  }

  async getMe() { return this.request('/auth/me'); }
  async logout() { await this.request('/auth/logout', { method: 'POST' }).catch(() => {}); this.clearTokens(); }

  // ─── USERS ────────────────────────────────────────────────
  async getUser(id) { return this.request(`/users/${id}`); }
  async updateProfile(data) { return this.request('/users/me', { method: 'PATCH', body: data }); }
  async searchUsers(params) { return this.request(`/users?${new URLSearchParams(params)}`); }
  async reportUser(data) { return this.request('/users/report', { method: 'POST', body: data }); }
  async getTrustHistory(id) { return this.request(`/users/${id}/trust-history`); }

  async uploadAvatar(file) {
    const formData = new FormData();
    formData.append('avatar', file);
    const res = await fetch(`${this.base}/users/me/avatar`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.token}` },
      body: formData,
    });
    if (!res.ok) throw new Error('Upload failed');
    return res.json();
  }

  async uploadBanner(file) {
    const formData = new FormData();
    formData.append('banner', file);
    const res = await fetch(`${this.base}/users/me/banner`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.token}` },
      body: formData,
    });
    if (!res.ok) throw new Error('Upload failed');
    return res.json();
  }

  // ─── POSTS ────────────────────────────────────────────────
  async getFeed(params) { return this.request(`/posts?${new URLSearchParams(params)}`); }
  async getPost(id) { return this.request(`/posts/${id}`); }
  async createPost(data) { return this.request('/posts', { method: 'POST', body: data }); }
  async editPost(id, data) { return this.request(`/posts/${id}`, { method: 'PATCH', body: data }); }
  async deletePost(id) { return this.request(`/posts/${id}`, { method: 'DELETE' }); }
  async toggleLike(id) { return this.request(`/posts/${id}/like`, { method: 'POST' }); }
  async addComment(id, content, parentId) { return this.request(`/posts/${id}/comment`, { method: 'POST', body: { content, parentId } }); }
  async getComments(postId) { return this.request(`/posts/${postId}/comments`); }
  async toggleCommentLike(commentId) { return this.request(`/posts/comments/${commentId}/like`, { method: 'POST' }); }
  async deleteComment(commentId) { return this.request(`/posts/comments/${commentId}`, { method: 'DELETE' }); }

  // ─── EVENTS ───────────────────────────────────────────────
  async getEvents(params) { return this.request(`/events?${new URLSearchParams(params)}`); }
  async getEvent(id) { return this.request(`/events/${id}`); }
  async createEvent(data) { return this.request('/events', { method: 'POST', body: data }); }
  async toggleRsvp(id, status) { return this.request(`/events/${id}/rsvp`, { method: 'POST', body: { status } }); }

  // ─── FRIENDSHIPS ──────────────────────────────────────────
  async getFriendshipStatus(id) { return this.request(`/users/${id}/friendship-status`); }
  async sendFriendRequest(id) { return this.request(`/users/${id}/friend`, { method: 'POST' }); }
  async removeFriend(id) { return this.request(`/users/${id}/friend`, { method: 'DELETE' }); }

  // ─── COMMUNITIES ──────────────────────────────────────────
  async getCommunities(params) { return this.request(`/communities?${new URLSearchParams(params)}`); }
  async getCommunity(id) { return this.request(`/communities/${id}`); }
  async createCommunity(data) { return this.request('/communities', { method: 'POST', body: data }); }
  async toggleJoin(id) { return this.request(`/communities/${id}/join`, { method: 'POST' }); }
  async getCommunity(id) { return this.request(`/communities/${id}`); }

  // ─── CHAT ─────────────────────────────────────────────────
  async getChatRooms() { return this.request('/chat/rooms'); }
  async getMessages(roomId, params) { return this.request(`/chat/rooms/${roomId}/messages?${new URLSearchParams(params || {})}`); }
  async sendMessage(roomId, data) { return this.request(`/chat/rooms/${roomId}/messages`, { method: 'POST', body: data }); }
  async createDm(targetUserId) { return this.request('/chat/dm', { method: 'POST', body: { targetUserId } }); }
  async markRead(roomId) { return this.request(`/chat/rooms/${roomId}/read`, { method: 'POST' }); }

  // ─── NOTIFICATIONS ────────────────────────────────────────
  async getNotifications(params) { return this.request(`/notifications?${new URLSearchParams(params || {})}`); }
  async markNotificationRead(id) { return this.request(`/notifications/${id}/read`, { method: 'PATCH' }); }
  async markAllRead() { return this.request('/notifications/read-all', { method: 'POST' }); }
}

export const api = new ApiClient();
export default api;
