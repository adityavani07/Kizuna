import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, MapPin, Users, Clock, ChevronRight, Plus, Zap, X } from 'lucide-react';
import { useAppStore } from '../store';
import './Events.css';

const categories = ['All', 'gaming', 'anime', 'sports', 'hobby', 'music', 'food', 'tech'];
const catIcons = { gaming: '🎮', anime: '🎌', sports: '⚽', hobby: '🎨', music: '🎵', food: '🍕', tech: '💻' };

function CreateEventModal({ isOpen, onClose }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('gaming');
  const [venue, setVenue] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [maxParticipants, setMaxParticipants] = useState('');
  const [loading, setLoading] = useState(false);
  const createEvent = useAppStore(s => s.createEvent);

  const handleSubmit = async () => {
    if (!title || !description || !startTime) return;
    setLoading(true);
    try {
      await createEvent({
        title, description, category, venue: venue || undefined,
        startTime: new Date(startTime).toISOString(),
        endTime: endTime ? new Date(endTime).toISOString() : undefined,
        maxParticipants: maxParticipants ? parseInt(maxParticipants) : undefined,
      });
      onClose();
      setTitle(''); setDescription(''); setVenue(''); setStartTime(''); setEndTime(''); setMaxParticipants('');
    } catch (err) { alert(err.message); }
    setLoading(false);
  };

  if (!isOpen) return null;
  return (
    <motion.div className="edit-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="edit-modal glass-card" initial={{ opacity: 0, scale: 0.9, y: 40 }} animate={{ opacity: 1, scale: 1, y: 0 }} onClick={e => e.stopPropagation()} style={{ maxWidth: 520 }}>
        <div className="edit-header">
          <h2>🎉 Create Event</h2>
          <button className="btn-icon" onClick={onClose}><X size={20} /></button>
        </div>
        <div className="edit-body" style={{ padding: '16px' }}>
          <label className="edit-label">Title</label>
          <input className="input-field" value={title} onChange={e => setTitle(e.target.value)} placeholder="Event name" maxLength={100} />
          <label className="edit-label" style={{ marginTop: 12 }}>Category</label>
          <div className="filter-bar" style={{ marginBottom: 12 }}>
            {categories.filter(c => c !== 'All').map(c => (
              <button key={c} className={`filter-chip ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>
                {catIcons[c] || '🎉'} {c}
              </button>
            ))}
          </div>
          <label className="edit-label">Description</label>
          <textarea className="input-field edit-textarea" value={description} onChange={e => setDescription(e.target.value)} placeholder="What's this event about?" rows={3} maxLength={2000} />
          <label className="edit-label" style={{ marginTop: 12 }}>Venue</label>
          <input className="input-field" value={venue} onChange={e => setVenue(e.target.value)} placeholder="Location (optional)" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
            <div><label className="edit-label">Start Time</label><input type="datetime-local" className="input-field" value={startTime} onChange={e => setStartTime(e.target.value)} /></div>
            <div><label className="edit-label">End Time</label><input type="datetime-local" className="input-field" value={endTime} onChange={e => setEndTime(e.target.value)} /></div>
          </div>
          <label className="edit-label" style={{ marginTop: 12 }}>Max Participants</label>
          <input type="number" className="input-field" value={maxParticipants} onChange={e => setMaxParticipants(e.target.value)} placeholder="Optional" min={2} />
          <button className="btn btn-primary btn-lg" onClick={handleSubmit} disabled={loading || !title || !description || !startTime} style={{ width: '100%', marginTop: 16 }}>
            {loading ? 'Creating...' : 'Create Event'} 🚀
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function Events() {
  const { events, eventsLoading, fetchEvents, toggleRsvp, selectedCity } = useAppStore();
  const [cat, setCat] = useState('All');
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    fetchEvents(selectedCity, cat === 'All' ? undefined : cat);
  }, []);

  const handleCatChange = (c) => {
    setCat(c);
    fetchEvents(selectedCity, c === 'All' ? undefined : c);
  };

  return (
    <div className="events-page">
      <header className="events-header">
        <div>
          <h1 className="page-title">Events <Zap size={20} className="neon-text" /></h1>
          <p className="page-subtitle">Discover what's happening in your city</p>
        </div>
        <button className="btn btn-primary" id="create-event-btn" onClick={() => setShowCreate(true)}><Plus size={16} /> Create Event</button>
      </header>

      <div className="filter-bar">
        {categories.map(c => (
          <button key={c} className={`filter-chip ${cat === c ? 'active' : ''}`} onClick={() => handleCatChange(c)} id={`event-filter-${c}`}>
            {c === 'All' ? '🔥 All' : `${catIcons[c] || ''} ${c}`}
          </button>
        ))}
      </div>

      {eventsLoading ? (
        <div className="empty-state"><span style={{ fontSize: '2rem' }}>⏳</span><h3>Loading events...</h3></div>
      ) : events.length === 0 ? (
        <div className="empty-state"><span style={{ fontSize: '3rem' }}>🎉</span><h3>No events yet</h3><p>Create the first event in your city!</p></div>
      ) : (
        <div className="events-grid">
          {events.map((event, i) => {
            const org = event.organizer;
            const pct = event.maxParticipants ? Math.round((event.currentParticipants / event.maxParticipants) * 100) : 0;
            return (
              <motion.div key={event.id} className="event-card glass-card" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }} id={`event-${event.id}`}>
                <div className="event-card-header" style={{ background: `linear-gradient(135deg, ${catIcons[event.category] ? 'rgba(124,58,237,0.2)' : 'rgba(6,182,212,0.2)'}, transparent)` }}>
                  <span className="event-cat-icon">{catIcons[event.category] || '🎉'}</span>
                  <span className="badge badge-purple">{event.category}</span>
                </div>
                <div className="event-card-body">
                  <h3 className="event-title">{event.title}</h3>
                  <p className="event-desc">{event.description}</p>
                  <div className="event-details">
                    <div className="event-detail"><Calendar size={14} /> {new Date(event.startTime).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
                    {event.venue && <div className="event-detail"><MapPin size={14} /> {event.venue}</div>}
                    <div className="event-detail"><Users size={14} /> {event.currentParticipants || 0}{event.maxParticipants ? `/${event.maxParticipants}` : ''}</div>
                  </div>
                  {event.maxParticipants && (
                    <div className="event-progress">
                      <div className="progress-bar"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
                      <span className="progress-text">{pct}% full</span>
                    </div>
                  )}
                  {org && (
                    <div className="event-organizer">
                      <img src={org.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${org.username}`} alt={org.displayName} className="avatar avatar-sm" />
                      <span>by {org.displayName}</span>
                    </div>
                  )}
                  <button className={`btn ${event.isRsvped ? 'btn-secondary' : 'btn-primary'} btn-lg event-rsvp`} onClick={() => toggleRsvp(event.id)} id={`rsvp-${event.id}`}>
                    {event.isRsvped ? 'Cancel RSVP' : 'RSVP'} <ChevronRight size={16} />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {showCreate && <CreateEventModal isOpen={showCreate} onClose={() => setShowCreate(false)} />}
      </AnimatePresence>
    </div>
  );
}
