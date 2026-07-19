import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from './store';
import socket from './socket';
import Sidebar from './components/Sidebar';
import CallOverlay from './components/CallOverlay';
import Home from './pages/Home';
import Chat from './pages/Chat';
import Events from './pages/Events';
import Communities from './pages/Communities';
import Profile from './pages/Profile';
import Explore from './pages/Explore';
import Notifications from './pages/Notifications';
import MapView from './pages/MapView';
import Auth from './pages/Auth';

function AppLayout() {
  const location = useLocation();
  const { isAuthenticated, authLoading, loadUser, user } = useAppStore();
  const isAuth = location.pathname === '/auth';
  const [incomingCall, setIncomingCall] = useState(null);

  useEffect(() => {
    loadUser();
  }, []);

  // Listen for real-time events once authenticated
  useEffect(() => {
    if (!isAuthenticated || !user) return;

    const unsubMsg = socket.onNewMessage((msg) => {
      const state = useAppStore.getState();
      const isActiveRoom = state.activeRoom === msg.roomId;
      state.addMessage(msg, isActiveRoom);
    });
    const unsubRead = socket.onMessagesRead(({ userId, roomId }) => {
      // Just record the time they read it.
      useAppStore.getState().updateRoomLastRead(roomId, new Date().toISOString());
    });
    const unsubNotif = socket.onNotification(() => {
      useAppStore.getState().fetchNotifications();
    });
    const unsubPost = socket.onNewPost((post) => {
      const state = useAppStore.getState();
      // Skip if current user created this post (already added by store.createPost)
      if (post.userId === state.user?.id) return;
      if (!state.posts.find(p => p.id === post.id)) {
        useAppStore.setState(s => ({ posts: [post, ...s.posts] }));
      }
    });

    // Global incoming call listener
    const unsubCall = socket.onIncomingCall(({ callerId, callType, callerInfo }) => {
      // Don't show if already in a call
      if (incomingCall) return;
      setIncomingCall({
        callerId,
        targetUserId: callerId,
        targetName: callerInfo?.displayName || 'Unknown',
        targetAvatar: callerInfo?.avatar || null,
        callType,
        direction: 'incoming',
      });
    });

    return () => { unsubMsg(); unsubRead(); unsubNotif(); unsubPost(); unsubCall(); };
  }, [isAuthenticated, user]);

  const handleCloseIncomingCall = () => { setIncomingCall(null); };

  // Show loading spinner while checking auth
  if (authLoading) {
    return (
      <div className="auth-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="splash-logo" style={{ width: 64, height: 64, margin: '0 auto 16px' }}>
            <span className="splash-kanji" style={{ fontSize: '2rem' }}>絆</span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Loading...</p>
        </div>
      </div>
    );
  }

  // Redirect to auth if not logged in
  if (!isAuthenticated && !isAuth) return <Navigate to="/auth" replace />;
  if (isAuthenticated && isAuth) return <Navigate to="/" replace />;
  if (isAuth) return <Auth />;

  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-container">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
            >
              <Routes location={location}>
                <Route path="/" element={<Home />} />
                <Route path="/explore" element={<Explore />} />
                <Route path="/chat" element={<Chat />} />
                <Route path="/events" element={<Events />} />
                <Route path="/communities" element={<Communities />} />
                <Route path="/map" element={<MapView />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/profile/:id" element={<Profile />} />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Global Incoming Call Overlay */}
      {incomingCall && (
        <CallOverlay
          callData={incomingCall}
          onClose={handleCloseIncomingCall}
          currentUser={user}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}
