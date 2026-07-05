import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, MessageCircle, Share2, MapPin, Clock, ChevronDown, Flame, Zap, Filter, Plus, Bookmark, MoreHorizontal, TrendingUp, Users, Shield, X, Send, Edit3, Trash2, CornerDownRight, ThumbsUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import api from '../api';
import './Home.css';

const postTypeIcons = { sports: '⚽', gaming: '🎮', anime: '🎌', food: '🍕', music: '🎵', study: '📚', event: '🎉', bikes: '🏍️', emergency: '🚨', freelance: '💼', networking: '🤝' };
const postTypeColors = { sports: '#10b981', gaming: '#7c3aed', anime: '#ec4899', food: '#f59e0b', music: '#06b6d4', study: '#3b82f6', event: '#f59e0b', bikes: '#ef4444' };
const cities = ['Surat', 'Ahmedabad', 'Mumbai', 'Delhi', 'Bangalore', 'All'];

function timeAgo(date) {
  const now = Date.now();
  const diff = now - new Date(date).getTime();
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} min ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} hr ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

/* ─── Comment Component ─── */
function CommentItem({ comment, postId, currentUserId, depth = 0 }) {
  const [replyInput, setReplyInput] = useState('');
  const [showReply, setShowReply] = useState(false);
  const [liked, setLiked] = useState(comment.isLiked || false);
  const [likeCount, setLikeCount] = useState(comment.likesCount || 0);
  const addComment = useAppStore(s => s.addComment);

  const handleReply = async () => {
    if (!replyInput.trim()) return;
    await addComment(postId, replyInput, comment.id);
    setReplyInput('');
    setShowReply(false);
  };

  const handleLike = async () => {
    try {
      const result = await api.toggleCommentLike(comment.id);
      setLiked(result.liked);
      setLikeCount(c => c + (result.liked ? 1 : -1));
    } catch {}
  };

  return (
    <div className={`comment-item ${depth > 0 ? 'comment-reply' : ''}`}>
      <img src={comment.user?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${comment.user?.username || 'x'}`} alt="" className="comment-avatar profile-link" onClick={() => comment.user?.id && (window.location.href = `/profile/${comment.user.id}`)} />
      <div className="comment-body">
        <div className="comment-header">
          <span className="comment-author profile-link" onClick={() => comment.user?.id && (window.location.href = `/profile/${comment.user.id}`)}>{comment.user?.displayName}</span>
          <span className="comment-time">{timeAgo(comment.createdAt)}</span>
        </div>
        <p className="comment-text">{comment.content}</p>
        <div className="comment-actions">
          <button className={`comment-action-btn ${liked ? 'liked' : ''}`} onClick={handleLike}>
            <ThumbsUp size={12} fill={liked ? '#ec4899' : 'none'} /> {likeCount > 0 && likeCount}
          </button>
          {depth === 0 && (
            <button className="comment-action-btn" onClick={() => setShowReply(!showReply)}>
              <CornerDownRight size={12} /> Reply
            </button>
          )}
        </div>
        {showReply && (
          <div className="comment-reply-input">
            <input type="text" value={replyInput} onChange={e => setReplyInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleReply()} placeholder={`Reply to ${comment.user?.displayName}...`} className="input-field" />
            <button className="btn btn-primary btn-sm" onClick={handleReply}><Send size={12} /></button>
          </div>
        )}
        {comment.replies?.length > 0 && (
          <div className="comment-replies">
            {comment.replies.map(r => <CommentItem key={r.id} comment={r} postId={postId} currentUserId={currentUserId} depth={1} />)}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Post Card ─── */
function PostCard({ post, index }) {
  const [saved, setSaved] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [comment, setComment] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const toggleLike = useAppStore(s => s.toggleLike);
  const addComment = useAppStore(s => s.addComment);
  const deletePost = useAppStore(s => s.deletePost);
  const editPost = useAppStore(s => s.editPost);
  const currentUser = useAppStore(s => s.user);
  const navigate = useNavigate();
  const user = post.user;
  if (!user) return null;

  const isOwner = currentUser?.id === user.id;

  const loadComments = async () => {
    if (commentsLoaded) return;
    try {
      const result = await api.getComments(post.id);
      setComments(result.comments || []);
      setCommentsLoaded(true);
    } catch {}
  };

  const handleToggleComments = () => {
    const next = !showComments;
    setShowComments(next);
    if (next) loadComments();
  };

  const handleComment = async () => {
    if (!comment.trim()) return;
    const newComment = await addComment(post.id, comment);
    setComments(prev => [...prev, { ...newComment, replies: [], likesCount: 0, isLiked: false }]);
    setComment('');
  };

  const handleEdit = async () => {
    if (!editContent.trim()) return;
    await editPost(post.id, { content: editContent });
    setEditing(false);
    setShowMenu(false);
  };

  const handleDelete = async () => {
    await deletePost(post.id);
    setConfirmDelete(false);
    setShowMenu(false);
  };

  return (
    <motion.article
      className="post-card glass-card"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08, duration: 0.4 }}
      id={`post-${post.id}`}
    >
      <div className="post-header">
        <div className="post-author">
          <div className="post-avatar-wrap profile-link" onClick={() => navigate(`/profile/${user.id}`)} title={`View ${user.displayName}'s profile`}>
            <img src={user.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`} alt={user.displayName} className="avatar avatar-md" />
            {user.isOnline && <span className="online-dot" />}
          </div>
          <div className="post-author-info">
            <div className="post-author-name profile-link" onClick={() => navigate(`/profile/${user.id}`)} title={`View ${user.displayName}'s profile`}>
              {user.displayName}
              {user.isVerified && <Shield size={14} className="verified-icon" />}
              <span className={`trust-badge trust-${user.trustLevel || 'bronze'}`}>{user.trustLevel || 'bronze'}</span>
            </div>
            <div className="post-meta">
              <MapPin size={12} /> {user.city || post.city} · {timeAgo(post.createdAt)}
            </div>
          </div>
        </div>
        <div style={{ position: 'relative' }}>
          <button className="btn-icon" onClick={() => setShowMenu(!showMenu)} id={`post-more-${post.id}`}><MoreHorizontal size={18} /></button>
          {showMenu && (
            <div className="post-menu">
              {isOwner && (
                <>
                  <button className="post-menu-item" onClick={() => { setEditing(true); setShowMenu(false); }}><Edit3 size={14} /> Edit</button>
                  <button className="post-menu-item danger" onClick={() => { setConfirmDelete(true); setShowMenu(false); }}><Trash2 size={14} /> Delete</button>
                </>
              )}
              <button className="post-menu-item" onClick={() => setShowMenu(false)}><Share2 size={14} /> Share</button>
            </div>
          )}
        </div>
      </div>

      <div className="post-type-badge" style={{ background: `${postTypeColors[post.type] || '#7c3aed'}20`, color: postTypeColors[post.type] || '#7c3aed' }}>
        {postTypeIcons[post.type] || '📝'} {post.type}
      </div>

      {editing ? (
        <div className="post-edit-area">
          <textarea value={editContent} onChange={e => setEditContent(e.target.value)} className="input-field edit-textarea" rows={3} />
          <div className="edit-actions">
            <button className="btn btn-secondary btn-sm" onClick={() => setEditing(false)}>Cancel</button>
            <button className="btn btn-primary btn-sm" onClick={handleEdit}>Save</button>
          </div>
        </div>
      ) : (
        <p className="post-content">{post.content}</p>
      )}

      {post.eventTime && (
        <div className="post-event-time">
          <Clock size={14} />
          <span>{new Date(post.eventTime).toLocaleString()}</span>
        </div>
      )}

      <div className="post-tags">
        {(Array.isArray(post.tags) ? post.tags : []).map(t => <span key={t} className="tag">#{t}</span>)}
      </div>

      <div className="post-actions">
        <button className={`post-action ${post.isLiked ? 'liked' : ''}`} onClick={() => toggleLike(post.id)} id={`like-${post.id}`}>
          <Heart size={18} fill={post.isLiked ? '#ec4899' : 'none'} /> <span>{post.likesCount || 0}</span>
        </button>
        <button className="post-action" onClick={handleToggleComments} id={`comment-${post.id}`}>
          <MessageCircle size={18} /> <span>{post.commentsCount || 0}</span>
        </button>
        <button className="post-action" id={`share-${post.id}`}>
          <Share2 size={18} /> <span>Share</span>
        </button>
        <button className={`post-action ${saved ? 'saved' : ''}`} onClick={() => setSaved(!saved)} id={`save-${post.id}`}>
          <Bookmark size={18} fill={saved ? '#f59e0b' : 'none'} />
        </button>
      </div>

      <AnimatePresence>
        {showComments && (
          <motion.div className="post-comment-section" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            {/* Existing comments */}
            <div className="comments-list">
              {comments.length === 0 && commentsLoaded && (
                <div className="no-comments">No comments yet. Be the first!</div>
              )}
              {comments.map(c => (
                <CommentItem key={c.id} comment={c} postId={post.id} currentUserId={currentUser?.id} />
              ))}
            </div>
            {/* New comment input */}
            <div className="comment-input-row">
              <input type="text" value={comment} onChange={e => setComment(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleComment()} placeholder="Write a comment..." className="input-field" />
              <button className="btn btn-primary btn-sm" onClick={handleComment}><Send size={14} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation */}
      <AnimatePresence>
        {confirmDelete && (
          <motion.div className="delete-confirm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <p>Delete this post?</p>
            <div className="delete-actions">
              <button className="btn btn-secondary btn-sm" onClick={() => setConfirmDelete(false)}>Cancel</button>
              <button className="btn btn-danger btn-sm" onClick={handleDelete}>Delete</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

/* ─── Home Page ─── */
export default function Home() {
  const { posts, postsLoading, fetchPosts, createPost, user, selectedCity, setSelectedCity } = useAppStore();
  const [showCreate, setShowCreate] = useState(false);
  const [newPost, setNewPost] = useState({ content: '', type: 'sports', tags: '' });
  const [filter, setFilter] = useState('all');
  const [showCityMenu, setShowCityMenu] = useState(false);

  useEffect(() => { fetchPosts(selectedCity, filter); }, [selectedCity, filter]);

  const handleCreate = async () => {
    if (!newPost.content.trim()) return;
    const tags = newPost.tags.split(',').map(t => t.trim()).filter(Boolean);
    await createPost({ ...newPost, tags });
    setNewPost({ content: '', type: 'sports', tags: '' });
    setShowCreate(false);
  };

  return (
    <div className="home-page page-container">
      <div className="home-header">
        <div>
          <h1 className="page-title"><Flame size={28} /> Feed</h1>
          <div className="city-selector">
            <button className="city-btn glass-card" onClick={() => setShowCityMenu(!showCityMenu)} id="city-selector">
              <MapPin size={14} /> {selectedCity} <ChevronDown size={14} />
            </button>
            {showCityMenu && (
              <div className="city-menu glass-card">
                {cities.map(c => (
                  <button key={c} className={`city-option ${selectedCity === c ? 'active' : ''}`} onClick={() => { setSelectedCity(c); setShowCityMenu(false); }}>{c}</button>
                ))}
              </div>
            )}
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)} id="create-post-btn"><Plus size={18} /> Post</button>
      </div>

      <div className="feed-filters">
        {['all', 'sports', 'gaming', 'anime', 'food', 'music', 'study'].map(t => (
          <button key={t} className={`filter-chip ${filter === t ? 'active' : ''}`} onClick={() => setFilter(t)}>{postTypeIcons[t] || '🔥'} {t}</button>
        ))}
      </div>

      {postsLoading ? (
        <div className="loading-state">Loading posts...</div>
      ) : posts.length === 0 ? (
        <div className="empty-state glass-card">
          <span style={{ fontSize: '3rem' }}>🏙️</span>
          <h3>No posts in {selectedCity} yet</h3>
          <p>Be the first to post something!</p>
        </div>
      ) : (
        <div className="posts-feed">
          {posts.map((post, i) => <PostCard key={post.id} post={post} index={i} />)}
        </div>
      )}

      {/* Create Post Modal */}
      <AnimatePresence>
        {showCreate && (
          <motion.div className="create-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="create-modal glass-card" initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}>
              <div className="create-header">
                <h3>Create Post</h3>
                <button className="btn-icon" onClick={() => setShowCreate(false)}><X size={20} /></button>
              </div>
              <div className="create-body">
                <div className="create-type-select">
                  {Object.entries(postTypeIcons).slice(0, 8).map(([key, icon]) => (
                    <button key={key} className={`type-chip ${newPost.type === key ? 'active' : ''}`} onClick={() => setNewPost({ ...newPost, type: key })}>
                      {icon} {key}
                    </button>
                  ))}
                </div>
                <textarea className="input-field create-textarea" value={newPost.content} onChange={e => setNewPost({ ...newPost, content: e.target.value })} placeholder="What's happening in your city?" rows={4} id="post-content-input" />
                <input type="text" className="input-field" value={newPost.tags} onChange={e => setNewPost({ ...newPost, tags: e.target.value })} placeholder="Tags (comma separated)" id="post-tags-input" />
              </div>
              <div className="create-footer">
                <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button className="btn btn-primary" onClick={handleCreate} id="submit-post">Post It</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
