import { NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Home, Search, MessageCircle, Calendar, Users, Map, Bell, User, LogOut, Settings } from 'lucide-react';
import { useAppStore } from '../store';
import './Sidebar.css';

const navItems = [
  { path: '/', icon: Home, label: 'Feed', id: 'nav-home' },
  { path: '/explore', icon: Search, label: 'Explore', id: 'nav-explore' },
  { path: '/chat', icon: MessageCircle, label: 'Messages', id: 'nav-chat' },
  { path: '/events', icon: Calendar, label: 'Events', id: 'nav-events' },
  { path: '/communities', icon: Users, label: 'Servers', id: 'nav-communities' },
  { path: '/map', icon: Map, label: 'Map', id: 'nav-map' },
  { path: '/notifications', icon: Bell, label: 'Alerts', id: 'nav-notifications' },
  { path: '/profile', icon: User, label: 'Profile', id: 'nav-profile' },
];

export default function Sidebar() {
  const navigate = useNavigate();
  const { user, unreadCount, logout } = useAppStore();

  const handleLogout = async () => {
    await logout();
    navigate('/auth');
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <span className="sidebar-kanji">絆</span>
      </div>
      <nav className="sidebar-nav">
        {navItems.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            id={item.id}
          >
            <item.icon size={20} />
            <span className="nav-label">{item.label}</span>
            {item.path === '/notifications' && unreadCount > 0 && (
              <span className="nav-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-footer">
        {user && (
          <div className="sidebar-user">
            <img
              src={user.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`}
              alt={user.displayName}
              className="avatar avatar-sm"
            />
            <div className="sidebar-user-info">
              <span className="sidebar-user-name">{user.displayName}</span>
              <span className="sidebar-user-city">{user.city}</span>
            </div>
          </div>
        )}
        <button className="btn-icon logout-btn" onClick={handleLogout} title="Logout" id="logout-btn">
          <LogOut size={18} />
        </button>
      </div>
    </aside>
  );
}
