import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Send, Paperclip, Phone, Video, MoreVertical, Search, ArrowLeft, Smile } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import socket from '../socket';
import CallOverlay from '../components/CallOverlay';
import './Chat.css';

function timeAgo(date) {
  if (!date) return '';
  const now = Date.now();
  const diff = now - new Date(date).getTime();
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
  return `${Math.floor(diff / 86400000)}d`;
}

export default function Chat() {
  const { chatRooms, chatLoading, fetchChatRooms, messages, messagesLoading, fetchMessages, sendMessage, user, activeRoom, setActiveRoom } = useAppStore();
  const [msgInput, setMsgInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [callData, setCallData] = useState(null);
  const messagesEnd = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchChatRooms();
  }, []);

  useEffect(() => {
    if (activeRoom) {
      fetchMessages(activeRoom);
      socket.joinRoom(activeRoom);
      socket.markRead(activeRoom);
    }
  }, [activeRoom]);

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    if (!msgInput.trim() || !activeRoom) return;
    sendMessage(activeRoom, msgInput);
    setMsgInput('');
  };

  // Derive the current room object BEFORE using it in handlers
  const room = activeRoom ? chatRooms.find(r => r.id === activeRoom) : null;

  // ─── CALLING ─────────────────────────────────────────────
  const startCall = (callType) => {
    if (!room || room.type !== 'dm' || !room.partnerId) {
      console.error('❌ Cannot start call: no room or not a DM', { room: !!room, type: room?.type, partnerId: room?.partnerId });
      return;
    }
    console.log(`📞 Starting ${callType} call to`, room.partnerId, room.name);
    setCallData({
      targetUserId: room.partnerId,
      targetName: room.name,
      targetAvatar: room.avatar,
      callType,
      direction: 'outgoing',
    });
  };

  const handleCloseCall = () => { setCallData(null); };

  const goToPartnerProfile = () => {
    if (room?.type === 'dm' && room?.partnerId) {
      navigate(`/profile/${room.partnerId}`);
    }
  };

  const filteredRooms = searchQuery
    ? chatRooms.filter(r => (r.name || '').toLowerCase().includes(searchQuery.toLowerCase()))
    : chatRooms;

  return (
    <div className="chat-page">
      {callData && (
        <CallOverlay callData={callData} onClose={handleCloseCall} currentUser={user} />
      )}

      <div className={`chat-list ${activeRoom ? 'hidden-mobile' : ''}`}>
        <div className="chat-list-header">
          <h2 className="page-title" style={{ fontSize: '1.3rem' }}>Messages</h2>
          <div className="chat-search">
            <Search size={16} />
            <input type="text" placeholder="Search conversations..." className="input-field" id="chat-search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
          </div>
        </div>
        <div className="chat-rooms">
          {chatLoading ? (
            <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading chats...</div>
          ) : filteredRooms.length === 0 ? (
            <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>No conversations yet</div>
          ) : (
            filteredRooms.map((r, i) => (
              <motion.button key={r.id} className={`chat-room-item ${activeRoom === r.id ? 'active' : ''}`} onClick={() => setActiveRoom(r.id)} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} id={`room-${r.id}`}>
                <div className="chat-room-avatar">
                  {r.avatar ? <img src={r.avatar} alt={r.name} className="avatar avatar-md" /> : r.type === 'dm' ? <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${r.name || 'x'}`} alt={r.name} className="avatar avatar-md" /> : <div className="avatar avatar-md group-avatar">{(r.name || '?')[0]}</div>}
                  {r.isOnline && <span className="online-dot" />}
                </div>
                <div className="chat-room-info">
                  <div className="chat-room-name">{r.name || 'Chat'}</div>
                  <div className="chat-room-last">{r.lastMessage?.content || 'No messages yet'}</div>
                </div>
                <div className="chat-room-meta">
                  <span className="chat-room-time">{r.lastMessage ? timeAgo(r.lastMessage.createdAt) : ''}</span>
                  {r.unreadCount > 0 && <span className="chat-unread">{r.unreadCount}</span>}
                </div>
              </motion.button>
            ))
          )}
        </div>
      </div>

      <div className={`chat-view ${!activeRoom ? 'hidden-mobile' : ''}`}>
        {activeRoom && room ? (
          <>
            <div className="chat-view-header">
              <button className="btn-icon back-btn" onClick={() => setActiveRoom(null)}><ArrowLeft size={20} /></button>
              <div className="chat-view-user" onClick={goToPartnerProfile} style={room.type === 'dm' ? { cursor: 'pointer' } : undefined}>
                {room.avatar ? <img src={room.avatar} alt={room.name} className="avatar avatar-sm" /> : room.type === 'dm' ? <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${room.name || 'x'}`} alt={room.name} className="avatar avatar-sm" /> : <div className="avatar avatar-sm group-avatar">{(room.name || '?')[0]}</div>}
                <div>
                  <div className="chat-view-name">{room.name || 'Chat'}</div>
                  {room.isOnline && <span className="chat-online-text">Online</span>}
                  {room.type !== 'dm' && <span className="chat-online-text">{room.memberCount || 0} members</span>}
                </div>
              </div>
              <div className="chat-view-actions">
                {room.type === 'dm' && (
                  <>
                    <button className="btn-icon" onClick={() => startCall('audio')} title="Voice call"><Phone size={18} /></button>
                    <button className="btn-icon" onClick={() => startCall('video')} title="Video call"><Video size={18} /></button>
                  </>
                )}
                <button className="btn-icon"><MoreVertical size={18} /></button>
              </div>
            </div>
            <div className="chat-messages">
              {messagesLoading ? (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading messages...</div>
              ) : (
                messages.map(m => (
                  <motion.div key={m.id} className={`chat-msg ${m.senderId === user?.id ? 'sent' : 'received'}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                    {m.senderId !== user?.id && m.sender && (
                      <img
                        src={m.sender.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${m.sender.username || 'x'}`}
                        alt="" className="chat-msg-avatar"
                        onClick={() => navigate(`/profile/${m.senderId}`)}
                        style={{ cursor: 'pointer' }}
                        title={`View ${m.sender.displayName}'s profile`}
                      />
                    )}
                    <div className="msg-bubble">
                      {m.senderId !== user?.id && m.sender && room?.type !== 'dm' && (
                        <span className="msg-sender" onClick={() => navigate(`/profile/${m.senderId}`)} style={{ cursor: 'pointer' }}>{m.sender.displayName}</span>
                      )}
                      <p>{m.content}</p>
                      <span className="msg-meta-row">
                        <span className="msg-time">{timeAgo(m.createdAt)}</span>
                        {m.senderId === user?.id && room?.type === 'dm' && room?.partnerLastRead && (
                          <span className={`msg-read-status ${new Date(m.createdAt) <= new Date(room.partnerLastRead) ? 'read' : ''}`}>
                            {new Date(m.createdAt) <= new Date(room.partnerLastRead) ? '✓✓' : '✓'}
                          </span>
                        )}
                      </span>
                    </div>
                  </motion.div>
                ))
              )}
              <div ref={messagesEnd} />
            </div>
            <div className="chat-input-bar">
              <button className="btn-icon"><Paperclip size={18} /></button>
              <input type="text" value={msgInput} onChange={e => setMsgInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSend()} placeholder="Type a message..." className="input-field chat-input" id="chat-input" />
              <button className="btn-icon"><Smile size={18} /></button>
              <button className="btn btn-primary btn-icon send-btn" onClick={handleSend} id="send-msg"><Send size={18} /></button>
            </div>
          </>
        ) : (
          <div className="chat-empty">
            <span style={{ fontSize: '4rem' }}>💬</span>
            <h3>Select a conversation</h3>
            <p>Choose from your existing chats or start a new one</p>
          </div>
        )}
      </div>
    </div>
  );
}
