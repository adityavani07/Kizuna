import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Bell, Check, CheckCheck, Calendar, Users, MessageCircle, Shield, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import api from '../api';
import './Notifications.css';

const typeIcons = { event: <Calendar size={18} />, social: <MessageCircle size={18} />, community: <Users size={18} />, safety: <Shield size={18} />, system: <Bell size={18} />, friend_request: <Users size={18} /> };
const typeColors = { event: '#f59e0b', social: '#ec4899', community: '#7c3aed', safety: '#10b981', system: '#06b6d4', friend_request: '#7c3aed' };

function timeAgo(date) {
  const diff = Date.now() - new Date(date).getTime();
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

export default function Notifications() {
  const navigate = useNavigate();
  const { notifications, unreadCount, notifLoading, fetchNotifications, markNotificationRead, markAllRead } = useAppStore();

  useEffect(() => {
    fetchNotifications();
  }, []);

  return (
    <div className="notifications-page">
      <header className="events-header">
        <div>
          <h1 className="page-title">Notifications <Bell size={20} className="neon-text" /></h1>
          <p className="page-subtitle">{unreadCount > 0 ? `${unreadCount} unread` : 'All caught up!'}</p>
        </div>
        {unreadCount > 0 && (
          <button className="btn btn-secondary btn-sm" onClick={markAllRead} id="mark-all-read">
            <CheckCheck size={14} /> Mark all read
          </button>
        )}
      </header>

      {notifLoading ? (
        <div className="empty-state"><span style={{ fontSize: '2rem' }}>⏳</span><h3>Loading notifications...</h3></div>
      ) : notifications.length === 0 ? (
        <div className="empty-state"><span style={{ fontSize: '3rem' }}>🔔</span><h3>No notifications</h3><p>You're all caught up!</p></div>
      ) : (
        <div className="notif-list">
          {notifications.map((n, i) => (
            <motion.div
              key={n.id}
              className={`notif-item glass-card ${!n.read ? 'unread' : ''}`}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => {
                if (!n.read) markNotificationRead(n.id);
                if (n.data) {
                  try {
                    const parsed = JSON.parse(n.data);
                    if (parsed.userId) navigate(`/profile/${parsed.userId}`);
                  } catch (e) {}
                }
              }}
              id={`notif-${n.id}`}
              style={{ cursor: n.data ? 'pointer' : 'default' }}
            >
              <div className="notif-icon" style={{ background: `${typeColors[n.type] || '#7c3aed'}20`, color: typeColors[n.type] || '#7c3aed' }}>
                {typeIcons[n.type] || <Bell size={18} />}
              </div>
              <div className="notif-content">
                <h4 className="notif-title">{n.title}</h4>
                <p className="notif-body">{n.body}</p>
                {n.type === 'friend_request' && n.data && (
                  <div className="notif-actions" style={{ marginTop: '8px', display: 'flex', gap: '8px' }}>
                    <button className="btn btn-primary btn-sm" onClick={(e) => {
                      e.stopPropagation();
                      api.sendFriendRequest(JSON.parse(n.data).userId)
                        .then(() => fetchNotifications()); // Refresh to clear or update
                    }}>Accept</button>
                    <button className="btn btn-secondary btn-sm" onClick={(e) => {
                      e.stopPropagation();
                      api.removeFriend(JSON.parse(n.data).userId)
                        .then(() => fetchNotifications());
                    }}>Decline</button>
                  </div>
                )}
                <span className="notif-time">{timeAgo(n.createdAt)}</span>
              </div>
              {!n.read && <div className="notif-unread-dot" />}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
