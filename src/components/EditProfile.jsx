import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Camera, Upload, Palette, Sparkles, Save, Plus, Trash2 } from 'lucide-react';
import './EditProfile.css';

const bannerPresets = [
  'linear-gradient(135deg, rgba(124,58,237,0.4), rgba(6,182,212,0.3), rgba(236,72,153,0.2))',
  'linear-gradient(135deg, #7c3aed, #06b6d4)',
  'linear-gradient(135deg, #ec4899, #f59e0b)',
  'linear-gradient(135deg, #10b981, #06b6d4)',
  'linear-gradient(135deg, #ef4444, #7c3aed)',
  'linear-gradient(135deg, #3b82f6, #a855f7)',
  'linear-gradient(135deg, #f59e0b, #10b981)',
  'linear-gradient(135deg, #ec4899, #7c3aed, #06b6d4)',
];

const moodOptions = [
  '🎮 Gaming mode', '🎨 Creating', '🏍️ Riding', '🎵 In the zone',
  '☕ Chilling', '🚀 Building', '📸 Exploring', '💪 Training',
  '📚 Studying', '🎉 Partying', '💤 AFK', '🔥 On fire',
  '🌙 Night owl', '☀️ Vibing', '🎯 Focused', '🤝 Looking to connect',
];

const allInterests = [
  'Gaming', 'Anime', 'Football', 'Cricket', 'Music', 'Art', 'Photography',
  'Coding', 'Tech', 'Fitness', 'Travel', 'Food', 'Movies', 'Bikes',
  'Cars', 'Fashion', 'Dance', 'Cooking', 'Reading', 'Yoga',
  'Basketball', 'Badminton', 'Swimming', 'Hiking', 'Cosplay',
  'Manga', 'K-Pop', 'EDM', 'Hip-Hop', 'Podcasts', 'Startups', 'Design',
];

const themeColors = [
  { name: 'Purple Haze', primary: '#7c3aed', secondary: '#a855f7' },
  { name: 'Cyber Cyan', primary: '#06b6d4', secondary: '#22d3ee' },
  { name: 'Neon Pink', primary: '#ec4899', secondary: '#f472b6' },
  { name: 'Emerald', primary: '#10b981', secondary: '#34d399' },
  { name: 'Sunset', primary: '#f59e0b', secondary: '#fbbf24' },
  { name: 'Cherry', primary: '#ef4444', secondary: '#f87171' },
  { name: 'Ocean', primary: '#3b82f6', secondary: '#60a5fa' },
  { name: 'Lavender', primary: '#8b5cf6', secondary: '#a78bfa' },
];

export default function EditProfile({ user, isOpen, onClose, onSave }) {
  const [tab, setTab] = useState('basic');
  const [form, setForm] = useState({
    displayName: user.displayName || '',
    username: user.username || '',
    bio: user.bio || '',
    mood: user.mood || '',
    banner: 0,
    themeColor: 0,
    interests: [...(user.interests || [])],
    socialLinks: {
      instagram: '', twitter: '', discord: '', github: '', youtube: '', ...(user.socialLinks || {}),
    },
    pronouns: '',
    customStatus: '',
  });

  const updateField = (field, value) => setForm(prev => ({ ...prev, [field]: value }));
  const toggleInterest = (interest) => {
    setForm(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest],
    }));
  };
  const updateSocial = (key, value) => setForm(prev => ({
    ...prev, socialLinks: { ...prev.socialLinks, [key]: value },
  }));

  const handleSave = () => {
    onSave(form);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div className="edit-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
        <motion.div className="edit-modal glass-card" initial={{ opacity: 0, scale: 0.9, y: 40 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 40 }} onClick={e => e.stopPropagation()}>
          
          <div className="edit-header">
            <h2><Sparkles size={20} className="neon-text" /> Customize Profile</h2>
            <button className="btn-icon" onClick={onClose} id="close-edit"><X size={20} /></button>
          </div>

          {/* Live Preview */}
          <div className="edit-preview">
            <div className="preview-banner" style={{ background: bannerPresets[form.banner] }}>
              <div className="preview-grid-overlay" />
            </div>
            <div className="preview-content">
              <div className="preview-avatar-wrap">
                <img src={user.avatar} alt="" className="avatar avatar-lg avatar-verified" />
                <button className="avatar-edit-btn" id="change-avatar"><Camera size={14} /></button>
              </div>
              <div className="preview-info">
                <span className="preview-name" style={{ color: themeColors[form.themeColor]?.primary }}>
                  {form.displayName || 'Display Name'}
                </span>
                <span className="preview-username">@{form.username || 'username'}</span>
                {form.mood && <span className="preview-mood">{form.mood}</span>}
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="edit-tabs">
            {[
              { key: 'basic', label: '✏️ Basic' },
              { key: 'style', label: '🎨 Style' },
              { key: 'interests', label: '❤️ Interests' },
              { key: 'social', label: '🔗 Links' },
            ].map(t => (
              <button key={t.key} className={`edit-tab ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)} id={`edit-tab-${t.key}`}>
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="edit-body">
            <AnimatePresence mode="wait">
              {tab === 'basic' && (
                <motion.div key="basic" className="edit-section" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <label className="edit-label">Display Name</label>
                  <input type="text" className="input-field" value={form.displayName} onChange={e => updateField('displayName', e.target.value)} maxLength={30} id="edit-display-name" />
                  
                  <label className="edit-label">Username</label>
                  <div className="input-prefix-wrap">
                    <span className="input-prefix">@</span>
                    <input type="text" className="input-field input-with-prefix" value={form.username} onChange={e => updateField('username', e.target.value.replace(/\s/g, ''))} maxLength={20} id="edit-username" />
                  </div>

                  <label className="edit-label">Bio</label>
                  <textarea className="input-field edit-textarea" value={form.bio} onChange={e => updateField('bio', e.target.value)} maxLength={160} placeholder="Tell people about yourself..." rows={3} id="edit-bio" />
                  <span className="char-count">{form.bio.length}/160</span>

                  <label className="edit-label">Pronouns</label>
                  <input type="text" className="input-field" value={form.pronouns} onChange={e => updateField('pronouns', e.target.value)} placeholder="e.g. he/him, she/her, they/them" id="edit-pronouns" />

                  <label className="edit-label">Mood / Status</label>
                  <div className="mood-grid">
                    {moodOptions.map(m => (
                      <button key={m} className={`mood-chip ${form.mood === m ? 'active' : ''}`} onClick={() => updateField('mood', form.mood === m ? '' : m)} type="button">
                        {m}
                      </button>
                    ))}
                  </div>

                  <label className="edit-label">Custom Status</label>
                  <input type="text" className="input-field" value={form.customStatus} onChange={e => updateField('customStatus', e.target.value)} placeholder="What are you up to?" maxLength={50} id="edit-custom-status" />
                </motion.div>
              )}

              {tab === 'style' && (
                <motion.div key="style" className="edit-section" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <label className="edit-label"><Palette size={14} /> Profile Banner</label>
                  <div className="banner-grid">
                    {bannerPresets.map((bg, i) => (
                      <button key={i} className={`banner-option ${form.banner === i ? 'active' : ''}`} style={{ background: bg }} onClick={() => updateField('banner', i)} id={`banner-${i}`} />
                    ))}
                    <button className="banner-option upload-banner" id="upload-banner">
                      <Upload size={18} />
                      <span>Upload</span>
                    </button>
                  </div>

                  <label className="edit-label"><Sparkles size={14} /> Profile Theme Color</label>
                  <div className="theme-grid">
                    {themeColors.map((t, i) => (
                      <button key={t.name} className={`theme-option ${form.themeColor === i ? 'active' : ''}`} onClick={() => updateField('themeColor', i)} id={`theme-${i}`}>
                        <div className="theme-swatch" style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})` }} />
                        <span>{t.name}</span>
                      </button>
                    ))}
                  </div>

                  <label className="edit-label"><Camera size={14} /> Avatar</label>
                  <div className="avatar-options">
                    <div className="current-avatar-preview">
                      <img src={user.avatar} alt="" className="avatar avatar-xl avatar-verified" />
                    </div>
                    <div className="avatar-actions">
                      <button className="btn btn-secondary btn-sm" id="upload-avatar"><Upload size={14} /> Upload Photo</button>
                      <button className="btn btn-secondary btn-sm" id="generate-avatar"><Sparkles size={14} /> Generate Avatar</button>
                    </div>
                  </div>
                </motion.div>
              )}

              {tab === 'interests' && (
                <motion.div key="interests" className="edit-section" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <label className="edit-label">Select Your Interests <span className="label-hint">({form.interests.length} selected)</span></label>
                  <div className="interests-grid">
                    {allInterests.map(interest => (
                      <button key={interest} className={`interest-option ${form.interests.includes(interest) ? 'active' : ''}`} onClick={() => toggleInterest(interest)} type="button" id={`interest-${interest.toLowerCase()}`}>
                        {form.interests.includes(interest) && <span className="interest-check">✓</span>}
                        {interest}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {tab === 'social' && (
                <motion.div key="social" className="edit-section" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  {[
                    { key: 'instagram', label: 'Instagram', prefix: 'instagram.com/', icon: '📷' },
                    { key: 'twitter', label: 'X / Twitter', prefix: 'x.com/', icon: '𝕏' },
                    { key: 'discord', label: 'Discord', prefix: '', icon: '🎮', placeholder: 'username#1234' },
                    { key: 'github', label: 'GitHub', prefix: 'github.com/', icon: '💻' },
                    { key: 'youtube', label: 'YouTube', prefix: 'youtube.com/@', icon: '▶️' },
                  ].map(s => (
                    <div key={s.key} className="social-input-group">
                      <label className="edit-label">{s.icon} {s.label}</label>
                      <div className="input-prefix-wrap">
                        {s.prefix && <span className="input-prefix social-prefix">{s.prefix}</span>}
                        <input type="text" className="input-field input-with-prefix" value={form.socialLinks[s.key]} onChange={e => updateSocial(s.key, e.target.value)} placeholder={s.placeholder || 'username'} id={`social-${s.key}`} />
                      </div>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="edit-footer">
            <button className="btn btn-secondary" onClick={onClose} id="cancel-edit">Cancel</button>
            <button className="btn btn-primary" onClick={handleSave} id="save-profile">
              <Save size={16} /> Save Changes
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
