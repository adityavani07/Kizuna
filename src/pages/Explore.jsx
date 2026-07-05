import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, MapPin, Users, Shield, ChevronRight, Compass, MessageCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import './Explore.css';

export default function Explore() {
  const navigate = useNavigate();
  const { nearbyUsers, usersLoading, fetchNearbyUsers, selectedCity, createDm } = useAppStore();
  const [query, setQuery] = useState('');

  useEffect(() => {
    fetchNearbyUsers(selectedCity);
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchNearbyUsers(query ? undefined : selectedCity, query || undefined);
  };

  const handleDm = async (userId) => {
    try {
      const result = await createDm(userId);
      useAppStore.setState({ activeRoom: result.roomId });
      navigate('/chat');
    } catch (err) { alert(err.message); }
  };

  const categories = [
    { name: 'Gaming', icon: '🎮', color: '#7c3aed' },
    { name: 'Anime', icon: '🎌', color: '#ec4899' },
    { name: 'Sports', icon: '⚽', color: '#10b981' },
    { name: 'Music', icon: '🎵', color: '#06b6d4' },
    { name: 'Food', icon: '🍕', color: '#f59e0b' },
    { name: 'Tech', icon: '💻', color: '#3b82f6' },
  ];

  return (
    <div className="explore-page">
      <header className="events-header">
        <div>
          <h1 className="page-title">Explore <Compass size={20} className="neon-text" /></h1>
          <p className="page-subtitle">Discover people and communities near you</p>
        </div>
      </header>

      <form className="explore-search glass-card" onSubmit={handleSearch}>
        <Search size={18} className="input-icon" />
        <input type="text" placeholder="Search people by name or username..." className="input-field" id="explore-search" value={query} onChange={e => setQuery(e.target.value)} />
        <button type="submit" className="btn btn-primary btn-sm">Search</button>
      </form>

      {/* Categories */}
      <div className="explore-cats">
        {categories.map(c => (
          <button key={c.name} className="explore-cat-card glass-card" onClick={() => { setQuery(''); fetchNearbyUsers(selectedCity); }} id={`explore-cat-${c.name.toLowerCase()}`}>
            <span style={{ fontSize: '1.6rem' }}>{c.icon}</span>
            <span style={{ fontSize: '0.8rem', color: c.color, fontWeight: 600 }}>{c.name}</span>
          </button>
        ))}
      </div>

      {/* People Near You */}
      <h2 className="section-title" style={{ marginTop: 24, marginBottom: 16 }}>
        <Users size={18} /> People in {selectedCity}
      </h2>

      {usersLoading ? (
        <div className="empty-state"><span style={{ fontSize: '2rem' }}>⏳</span><h3>Searching...</h3></div>
      ) : nearbyUsers.length === 0 ? (
        <div className="empty-state"><span style={{ fontSize: '3rem' }}>🔍</span><h3>No users found</h3><p>Try a different search or city</p></div>
      ) : (
        <div className="people-grid">
          {nearbyUsers.map((u, i) => (
            <motion.div key={u.id} className="person-card glass-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} id={`user-${u.id}`}>
              <div className="person-header">
                <div className="person-avatar-wrap">
                  <img src={u.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`} alt={u.displayName} className="avatar avatar-lg" />
                  {u.isOnline && <span className="online-dot" />}
                </div>
                <div className="person-info">
                  <div className="person-name">
                    {u.displayName}
                    {u.isVerified && <Shield size={14} className="verified-icon" />}
                  </div>
                  <p className="person-username">@{u.username}</p>
                  {u.mood && <p className="person-mood">{u.mood}</p>}
                </div>
              </div>
              <div className="person-meta">
                <span><MapPin size={12} /> {u.area || u.city}</span>
                <span className={`trust-badge trust-${u.trustLevel}`}>{u.trustLevel}</span>
              </div>
              {u.interests && u.interests.length > 0 && (
                <div className="person-interests">
                  {u.interests.slice(0, 4).map(t => <span key={t} className="interest-chip interest-chip-sm">{t}</span>)}
                </div>
              )}
              <div className="person-actions">
                <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/profile/${u.id}`)}>View</button>
                <button className="btn btn-primary btn-sm" onClick={() => handleDm(u.id)} id={`dm-${u.id}`}><MessageCircle size={14} /> DM</button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
