import { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Home, Search, MessageCircle, Calendar, Users, Map, Bell, User, LogOut, Menu, X, ChevronRight } from 'lucide-react';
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
  const location = useLocation();
  const { user, unreadCount, chatRooms, logout } = useAppStore();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const totalUnreadChats = chatRooms.reduce((acc, r) => acc + (r.unreadCount || 0), 0);

  const handleLogout = async () => {
    setDrawerOpen(false);
    await logout();
    navigate('/auth');
  };

  const handleNavClick = () => {
    setDrawerOpen(false);
  };

  // Get current page title for mobile header
  const currentPage = navItems.find(item => 
    item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
  );

  return (
    <>
      {/* ─── DESKTOP SIDEBAR (unchanged) ─── */}
      <aside className="sidebar desktop-sidebar">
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
              {item.path === '/chat' && totalUnreadChats > 0 && (
                <span className="nav-badge">{totalUnreadChats > 9 ? '9+' : totalUnreadChats}</span>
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
            </div>
          )}
          <button className="btn-icon logout-btn" onClick={handleLogout} title="Logout" id="logout-btn">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      {/* ─── MOBILE TOP BAR ─── */}
      <header className="mobile-topbar">
        <div className="mobile-topbar-left">
          <div className="mobile-logo">
            <span className="mobile-kanji">絆</span>
          </div>
          <span className="mobile-page-title">{currentPage?.label || 'KIZUNA'}</span>
        </div>
        <div className="mobile-topbar-right">
          {(unreadCount > 0 || totalUnreadChats > 0) && (
            <NavLink to={unreadCount > 0 ? "/notifications" : "/chat"} className="mobile-notif-btn">
              <Bell size={18} />
              <span className="mobile-notif-badge">{(unreadCount + totalUnreadChats) > 9 ? '9+' : (unreadCount + totalUnreadChats)}</span>
            </NavLink>
          )}
          <button className="mobile-menu-btn" onClick={() => setDrawerOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
        </div>
      </header>

      {/* ─── MOBILE DRAWER OVERLAY ─── */}
      {drawerOpen && (
        <div className="drawer-overlay" onClick={() => setDrawerOpen(false)} />
      )}

      {/* ─── MOBILE DRAWER (slides from right) ─── */}
      <div className={`mobile-drawer ${drawerOpen ? 'open' : ''}`}>
        <div className="drawer-header">
          <div className="drawer-brand">
            <div className="drawer-logo">
              <span className="drawer-kanji">絆</span>
            </div>
            <div>
              <div className="drawer-title">KIZUNA</div>
              <div className="drawer-subtitle">Your City. Your People.</div>
            </div>
          </div>
          <button className="drawer-close" onClick={() => setDrawerOpen(false)} aria-label="Close menu">
            <X size={22} />
          </button>
        </div>

        {/* User card */}
        {user && (
          <NavLink to="/profile" className="drawer-user-card" onClick={handleNavClick}>
            <img
              src={user.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`}
              alt={user.displayName}
              className="drawer-user-avatar"
            />
            <div className="drawer-user-info">
              <span className="drawer-user-name">{user.displayName}</span>
              <span className="drawer-user-city">📍 {user.city}</span>
            </div>
            <ChevronRight size={16} className="drawer-chevron" />
          </NavLink>
        )}

        {/* Navigation items */}
        <nav className="drawer-nav">
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) => `drawer-nav-item ${isActive ? 'active' : ''}`}
              onClick={handleNavClick}
              id={`drawer-${item.id}`}
            >
              <div className="drawer-nav-icon">
                <item.icon size={20} />
              </div>
              <span className="drawer-nav-label">{item.label}</span>
              {item.path === '/notifications' && unreadCount > 0 && (
                <span className="drawer-nav-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
              )}
              {item.path === '/chat' && totalUnreadChats > 0 && (
                <span className="drawer-nav-badge">{totalUnreadChats > 9 ? '9+' : totalUnreadChats}</span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Drawer footer */}
        <div className="drawer-footer">
          <button className="drawer-logout" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Log Out</span>
          </button>
        </div>
      </div>
    </>
  );
}
