import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Shield, ChevronRight, Plus, X } from 'lucide-react';
import { useAppStore } from '../store';
import './Communities.css';

function CreateCommunityModal({ isOpen, onClose }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Gaming');
  const [color, setColor] = useState('#7c3aed');
  const [loading, setLoading] = useState(false);
  const createCommunity = useAppStore(s => s.createCommunity);

  const cats = ['Gaming', 'Anime', 'Sports', 'Food', 'Tech', 'Music', 'Art', 'Auto', 'Fitness'];
  const colors = ['#7c3aed', '#ec4899', '#10b981', '#f59e0b', '#06b6d4', '#ef4444', '#3b82f6', '#a855f7'];

  const handleSubmit = async () => {
    if (!name || name.length < 2) return;
    setLoading(true);
    try {
      await createCommunity({ name, description: description || undefined, category, color });
      onClose();
      setName(''); setDescription('');
    } catch (err) { alert(err.message); }
    setLoading(false);
  };

  if (!isOpen) return null;
  return (
    <motion.div className="edit-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="edit-modal glass-card" initial={{ opacity: 0, scale: 0.9, y: 40 }} animate={{ opacity: 1, scale: 1, y: 0 }} onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="edit-header">
          <h2>🏗️ Create Community</h2>
          <button className="btn-icon" onClick={onClose}><X size={20} /></button>
        </div>
        <div className="edit-body" style={{ padding: '16px' }}>
          <label className="edit-label">Name</label>
          <input className="input-field" value={name} onChange={e => setName(e.target.value)} placeholder="Community name" maxLength={50} />
          <label className="edit-label" style={{ marginTop: 12 }}>Category</label>
          <div className="filter-bar" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
            {cats.map(c => (
              <button key={c} className={`filter-chip ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>{c}</button>
            ))}
          </div>
          <label className="edit-label">Description</label>
          <textarea className="input-field edit-textarea" value={description} onChange={e => setDescription(e.target.value)} placeholder="What's this community about?" rows={3} maxLength={500} />
          <label className="edit-label" style={{ marginTop: 12 }}>Color</label>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            {colors.map(c => (
              <button key={c} onClick={() => setColor(c)} style={{ width: 32, height: 32, borderRadius: '50%', background: c, border: color === c ? '3px solid white' : '3px solid transparent', cursor: 'pointer' }} />
            ))}
          </div>
          <button className="btn btn-primary btn-lg" onClick={handleSubmit} disabled={loading || !name} style={{ width: '100%' }}>
            {loading ? 'Creating...' : 'Create Community'} 🚀
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function Communities() {
  const { communities, communitiesLoading, fetchCommunities, toggleJoin, user } = useAppStore();
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    fetchCommunities();
  }, []);

  const catColors = { Gaming: '#7c3aed', Anime: '#ec4899', Sports: '#10b981', Food: '#f59e0b', Tech: '#06b6d4', Auto: '#ef4444', Music: '#3b82f6', Art: '#a855f7', Fitness: '#ef4444' };

  return (
    <div className="communities-page">
      <header className="events-header">
        <div>
          <h1 className="page-title">Communities <Users size={20} className="neon-text" /></h1>
          <p className="page-subtitle">City-based servers for your interests</p>
        </div>
        <button className="btn btn-primary" id="create-community-btn" onClick={() => setShowCreate(true)}><Plus size={16} /> Create</button>
      </header>

      {communitiesLoading ? (
        <div className="empty-state"><span style={{ fontSize: '2rem' }}>⏳</span><h3>Loading communities...</h3></div>
      ) : communities.length === 0 ? (
        <div className="empty-state"><span style={{ fontSize: '3rem' }}>🏗️</span><h3>No communities yet</h3><p>Create the first community!</p></div>
      ) : (
        <div className="communities-grid">
          {communities.map((c, i) => {
            const clr = c.color || catColors[c.category] || '#7c3aed';
            const isOwner = c.ownerId === user?.id || c.owner?.id === user?.id;
            return (
              <motion.div key={c.id} className="community-card glass-card" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.08 }} id={`community-${c.id}`}>
                <div className="community-banner" style={{ background: `linear-gradient(135deg, ${clr}40, ${clr}10)` }}>
                  <div className="community-avatar-lg" style={{ background: clr }}>
                    {c.name[0]}
                  </div>
                </div>
                <div className="community-body">
                  <div className="community-name-row">
                    <h3>{c.name}</h3>
                    {c.isVerified && <Shield size={16} className="verified-icon" />}
                  </div>
                  <p className="community-desc">{c.description}</p>
                  <div className="community-meta">
                    <span className="badge" style={{ background: `${clr}20`, color: clr }}>{c.category}</span>
                    <span className="community-members"><Users size={14} /> {(c.memberCount || 0).toLocaleString()} members</span>
                  </div>
                  <button
                    className={`btn ${c.isJoined || isOwner ? 'btn-secondary' : 'btn-secondary'} community-join`}
                    onClick={() => !isOwner && toggleJoin(c.id)}
                    disabled={isOwner}
                    id={`join-community-${c.id}`}
                  >
                    {isOwner ? 'Owner' : c.isJoined ? 'Leave Server' : 'Join Server'} <ChevronRight size={16} />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {showCreate && <CreateCommunityModal isOpen={showCreate} onClose={() => { setShowCreate(false); fetchCommunities(); }} />}
      </AnimatePresence>
    </div>
  );
}
