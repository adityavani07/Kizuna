import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, MapPin, Clock, Edit3, Settings, Star, Users, Calendar, MessageCircle, X, Save, Camera, ChevronLeft, Link2, Palette } from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import api from '../api';
import './Profile.css';

const trustColors = { bronze: '#cd7f32', silver: '#c0c0c0', gold: '#ffd700', elite: '#7c3aed' };
const themeColors = [
  'linear-gradient(135deg, #7c3aed, #ec4899)',
  'linear-gradient(135deg, #06b6d4, #3b82f6)',
  'linear-gradient(135deg, #10b981, #06b6d4)',
  'linear-gradient(135deg, #f59e0b, #ef4444)',
  'linear-gradient(135deg, #ec4899, #a855f7)',
  'linear-gradient(135deg, #ef4444, #f59e0b)',
  'linear-gradient(135deg, #1e293b, #334155)',
  'linear-gradient(135deg, #0f172a, #7c3aed)',
];

const interestOptions = ['Gaming', 'Anime', 'Sports', 'Music', 'Food', 'Photography', 'Coding', 'Art', 'Travel', 'Fitness', 'Movies', 'Reading', 'Bikes', 'Tech', 'Fashion', 'Dance'];

export default function Profile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: authUser, updateProfile, uploadAvatar, uploadBanner, createDm } = useAppStore();
  const [profileUser, setProfileUser] = useState(null);
  const [friendshipStatus, setFriendshipStatus] = useState('none');
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editData, setEditData] = useState({});
  const [saveLoading, setSaveLoading] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [bannerUploading, setBannerUploading] = useState(false);
  const avatarRef = useRef(null);
  const bannerRef = useRef(null);

  const isOwnProfile = !id || id === authUser?.id;
  const displayUser = isOwnProfile ? authUser : profileUser;

  useEffect(() => {
    if (!isOwnProfile && id) {
      setLoading(true);
      Promise.all([
        api.getUser(id),
        api.getFriendshipStatus(id)
      ])
        .then(([u, fRes]) => {
          setProfileUser(u);
          setFriendshipStatus(fRes.status);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [id, isOwnProfile]);

  const startEdit = () => {
    setEditData({
      displayName: authUser.displayName || '',
      bio: authUser.bio || '',
      mood: authUser.mood || '',
      city: authUser.city || '',
      area: authUser.area || '',
      state: authUser.state || '',
      pronouns: authUser.pronouns || '',
      interests: authUser.interests || [],
      socialLinks: authUser.socialLinks || {},
      themeColor: authUser.themeColor || 0,
    });
    setEditing(true);
  };

  const handleSave = async () => {
    setSaveLoading(true);
    try {
      await updateProfile({
        displayName: editData.displayName,
        bio: editData.bio || undefined,
        mood: editData.mood || undefined,
        city: editData.city,
        area: editData.area || undefined,
        state: editData.state,
        pronouns: editData.pronouns || undefined,
        interests: editData.interests,
        socialLinks: editData.socialLinks,
        themeColor: editData.themeColor,
      });
      setEditing(false);
    } catch (err) { alert(err.message); }
    setSaveLoading(false);
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setAvatarUploading(true);
    try {
      await uploadAvatar(file);
    } catch (err) { alert('Upload failed: ' + err.message); }
    setAvatarUploading(false);
  };

  const handleBannerUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setBannerUploading(true);
    try {
      await uploadBanner(file);
    } catch (err) { alert('Upload failed: ' + err.message); }
    setBannerUploading(false);
  };

  const toggleInterest = (interest) => {
    setEditData(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest],
    }));
  };

  const handleDm = async () => {
    if (!displayUser || friendshipStatus !== 'accepted') return;
    try {
      const result = await createDm(displayUser.id);
      useAppStore.setState({ activeRoom: result.roomId });
      navigate('/chat');
    } catch (err) { alert(err.message); }
  };

  const handleFriendAction = async (action) => {
    if (!displayUser) return;
    try {
      if (action === 'add' || action === 'accept') {
        const res = await api.sendFriendRequest(displayUser.id);
        setFriendshipStatus(res.status);
      } else if (action === 'remove' || action === 'cancel') {
        const res = await api.removeFriend(displayUser.id);
        setFriendshipStatus(res.status);
      }
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) {
    return <div className="profile-page"><div className="empty-state"><span style={{ fontSize: '2rem' }}>⏳</span><h3>Loading profile...</h3></div></div>;
  }
  if (!displayUser) {
    return <div className="profile-page"><div className="empty-state"><span style={{ fontSize: '3rem' }}>👤</span><h3>User not found</h3></div></div>;
  }

  const trustColor = trustColors[displayUser.trustLevel] || '#c0c0c0';

  return (
    <div className="profile-page">
      {!isOwnProfile && (
        <button className="btn btn-secondary btn-sm" onClick={() => navigate(-1)} style={{ marginBottom: 12 }}><ChevronLeft size={16} /> Back</button>
      )}

      {/* Banner */}
      <div
        className="profile-banner"
        style={{
          background: displayUser.banner
            ? `url(${displayUser.banner}) center/cover`
            : themeColors[displayUser.themeColor || 0]
        }}
      >
        {isOwnProfile && (
          <>
            <button className="banner-upload-btn" onClick={() => bannerRef.current?.click()} disabled={bannerUploading}>
              <Camera size={16} /> {bannerUploading ? 'Uploading...' : 'Change Banner'}
            </button>
            <input ref={bannerRef} type="file" accept="image/*" hidden onChange={handleBannerUpload} />
          </>
        )}
        <div className="profile-avatar-section">
          <div className="profile-avatar-wrap">
            <img src={displayUser.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${displayUser.username}`} alt={displayUser.displayName} className="profile-avatar" />
            {displayUser.isOnline && <span className="online-dot online-dot-lg" />}
            {isOwnProfile && (
              <>
                <button className="avatar-upload-btn" onClick={() => avatarRef.current?.click()} disabled={avatarUploading}>
                  <Camera size={14} />
                </button>
                <input ref={avatarRef} type="file" accept="image/*" hidden onChange={handleAvatarUpload} />
              </>
            )}
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="profile-info glass-card">
        <div className="profile-header-row">
          <div>
            <h1 className="profile-display-name">
              {displayUser.displayName}
              {displayUser.isVerified && <Shield size={18} className="verified-icon" />}
            </h1>
            <p className="profile-username">@{displayUser.username} {displayUser.pronouns && `· ${displayUser.pronouns}`}</p>
          </div>
          {isOwnProfile ? (
            <button className="btn btn-secondary btn-sm" onClick={startEdit} id="edit-profile-btn"><Edit3 size={14} /> Edit</button>
          ) : (
            <div className="profile-actions" style={{ display: 'flex', gap: '8px' }}>
              {friendshipStatus === 'none' && (
                <button className="btn btn-primary btn-sm" onClick={() => handleFriendAction('add')}><Users size={14} /> Add Friend</button>
              )}
              {friendshipStatus === 'pending_sent' && (
                <button className="btn btn-secondary btn-sm" onClick={() => handleFriendAction('cancel')}><Clock size={14} /> Request Sent</button>
              )}
              {friendshipStatus === 'pending_received' && (
                <button className="btn btn-primary btn-sm" onClick={() => handleFriendAction('accept')}>Accept Request</button>
              )}
              {friendshipStatus === 'accepted' && (
                <>
                  <button className="btn btn-primary btn-sm" onClick={handleDm} id="dm-user-btn"><MessageCircle size={14} /> Message</button>
                  <button className="btn btn-secondary btn-sm" onClick={() => handleFriendAction('remove')} aria-label="Remove Friend"><X size={14} /></button>
                </>
              )}
            </div>
          )}
        </div>

        {displayUser.mood && <div className="profile-mood">{displayUser.mood}</div>}
        {displayUser.bio && <p className="profile-bio">{displayUser.bio}</p>}

        <div className="profile-meta">
          <span><MapPin size={14} /> {displayUser.area ? `${displayUser.area}, ` : ''}{displayUser.city}, {displayUser.state}</span>
          <span><Clock size={14} /> Joined {new Date(displayUser.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</span>
        </div>

        {/* Trust Badge */}
        <div className="profile-trust glass-card" style={{ borderColor: trustColor + '40' }}>
          <div className="trust-score-circle" style={{ borderColor: trustColor }}>
            <span className="trust-score-num">{displayUser.trustScore}</span>
          </div>
          <div>
            <span className="trust-level" style={{ color: trustColor }}>{displayUser.trustLevel?.toUpperCase()} Trust</span>
            <span className="trust-sub">Community reputation score</span>
          </div>
        </div>

        {/* Stats */}
        {displayUser._count && (
          <div className="profile-stats">
            <div className="profile-stat"><span className="stat-num">{displayUser._count.posts || 0}</span><span className="stat-label">Posts</span></div>
            <div className="profile-stat"><span className="stat-num">{displayUser._count.events || 0}</span><span className="stat-label">Events</span></div>
            <div className="profile-stat"><span className="stat-num">{displayUser._count.communityMembers || 0}</span><span className="stat-label">Groups</span></div>
          </div>
        )}

        {/* Interests */}
        {displayUser.interests && displayUser.interests.length > 0 && (
          <div className="profile-interests">
            <h3 className="section-title">Interests</h3>
            <div className="interest-chips">
              {displayUser.interests.map(i => <span key={i} className="interest-chip">{i}</span>)}
            </div>
          </div>
        )}

        {/* Social Links */}
        {displayUser.socialLinks && Object.keys(displayUser.socialLinks).length > 0 && (
          <div className="profile-socials">
            <h3 className="section-title">Social</h3>
            <div className="social-links">
              {Object.entries(displayUser.socialLinks).map(([k, v]) => v && (
                <span key={k} className="social-link-badge">
                  {k === 'instagram' ? '📸' : k === 'discord' ? '🎮' : k === 'github' ? '💻' : k === 'twitter' ? '🐦' : '🔗'} {v}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      <AnimatePresence>
        {editing && (
          <motion.div className="edit-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditing(false)}>
            <motion.div className="edit-modal glass-card" initial={{ opacity: 0, scale: 0.9, y: 40 }} animate={{ opacity: 1, scale: 1, y: 0 }} onClick={e => e.stopPropagation()}>
              <div className="edit-header">
                <h2>Edit Profile</h2>
                <button className="btn-icon" onClick={() => setEditing(false)}><X size={20} /></button>
              </div>
              <div className="edit-body">
                <label className="edit-label">Display Name</label>
                <input className="input-field" value={editData.displayName} onChange={e => setEditData({ ...editData, displayName: e.target.value })} />

                <label className="edit-label" style={{ marginTop: 12 }}>Bio</label>
                <textarea className="input-field edit-textarea" value={editData.bio} onChange={e => setEditData({ ...editData, bio: e.target.value })} rows={3} maxLength={300} />

                <label className="edit-label" style={{ marginTop: 12 }}>Mood / Status</label>
                <input className="input-field" value={editData.mood} onChange={e => setEditData({ ...editData, mood: e.target.value })} placeholder="🎮 Gaming mode" />

                <label className="edit-label" style={{ marginTop: 12 }}>Pronouns</label>
                <input className="input-field" value={editData.pronouns} onChange={e => setEditData({ ...editData, pronouns: e.target.value })} placeholder="he/him" />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: 12 }}>
                  <div><label className="edit-label">City</label><input className="input-field" value={editData.city} onChange={e => setEditData({ ...editData, city: e.target.value })} /></div>
                  <div><label className="edit-label">Area</label><input className="input-field" value={editData.area} onChange={e => setEditData({ ...editData, area: e.target.value })} /></div>
                  <div><label className="edit-label">State</label><input className="input-field" value={editData.state} onChange={e => setEditData({ ...editData, state: e.target.value })} /></div>
                </div>

                {/* Theme Color Picker */}
                <label className="edit-label" style={{ marginTop: 16 }}><Palette size={14} /> Profile Theme</label>
                <div className="theme-picker">
                  {themeColors.map((color, i) => (
                    <button
                      key={i}
                      className={`theme-swatch ${editData.themeColor === i ? 'active' : ''}`}
                      style={{ background: color }}
                      onClick={() => setEditData({ ...editData, themeColor: i })}
                    />
                  ))}
                </div>

                {/* Interests */}
                <label className="edit-label" style={{ marginTop: 16 }}>Interests</label>
                <div className="interest-picker">
                  {interestOptions.map(opt => (
                    <button
                      key={opt}
                      className={`interest-option ${editData.interests?.includes(opt) ? 'active' : ''}`}
                      onClick={() => toggleInterest(opt)}
                    >{opt}</button>
                  ))}
                </div>

                {/* Social Links */}
                <label className="edit-label" style={{ marginTop: 16 }}>Social Links</label>
                <div className="social-edit-grid">
                  <div className="social-edit-row">
                    <span className="social-edit-icon">📸</span>
                    <input className="input-field" value={editData.socialLinks?.instagram || ''} onChange={e => setEditData({ ...editData, socialLinks: { ...editData.socialLinks, instagram: e.target.value } })} placeholder="Instagram handle" />
                  </div>
                  <div className="social-edit-row">
                    <span className="social-edit-icon">🎮</span>
                    <input className="input-field" value={editData.socialLinks?.discord || ''} onChange={e => setEditData({ ...editData, socialLinks: { ...editData.socialLinks, discord: e.target.value } })} placeholder="Discord tag" />
                  </div>
                  <div className="social-edit-row">
                    <span className="social-edit-icon">💻</span>
                    <input className="input-field" value={editData.socialLinks?.github || ''} onChange={e => setEditData({ ...editData, socialLinks: { ...editData.socialLinks, github: e.target.value } })} placeholder="GitHub username" />
                  </div>
                  <div className="social-edit-row">
                    <span className="social-edit-icon">🐦</span>
                    <input className="input-field" value={editData.socialLinks?.twitter || ''} onChange={e => setEditData({ ...editData, socialLinks: { ...editData.socialLinks, twitter: e.target.value } })} placeholder="Twitter/X handle" />
                  </div>
                </div>

                <button className="btn btn-primary btn-lg" onClick={handleSave} disabled={saveLoading} style={{ width: '100%', marginTop: 16 }}>
                  {saveLoading ? 'Saving...' : 'Save Changes'} <Save size={16} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
