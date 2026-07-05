import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Mail, Phone, Eye, EyeOff, Shield, ChevronRight, User, MapPin, Lock, AlertCircle } from 'lucide-react';
import { useAppStore } from '../store';
import './Auth.css';

export default function Auth() {
  const navigate = useNavigate();
  const login = useAppStore(s => s.login);
  const register = useAppStore(s => s.register);
  const [showSplash, setShowSplash] = useState(true);
  const [mode, setMode] = useState('login');
  const [showPass, setShowPass] = useState(false);
  const [step, setStep] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Login form
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');

  // Register form
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regCity, setRegCity] = useState('Surat');
  const [regState, setRegState] = useState('Gujarat');

  useEffect(() => {
    const t = setTimeout(() => setShowSplash(false), 2500);
    return () => clearTimeout(t);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(loginId, loginPass);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Login failed');
    }
    setLoading(false);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    if (step < 3) {
      // Validate current step
      if (step === 1) {
        if (!regEmail && !regPhone) { setError('Email or phone required'); return; }
        if (!regPass || regPass.length < 8) { setError('Password must be 8+ characters'); return; }
      }
      setStep(step + 1);
      return;
    }

    if (!regUsername || regUsername.length < 3) { setError('Username must be 3+ characters'); return; }
    if (!regDisplayName) { setError('Display name required'); return; }
    if (!regCity) { setError('City required'); return; }

    setLoading(true);
    try {
      await register({
        email: regEmail || undefined,
        phone: regPhone || undefined,
        username: regUsername,
        displayName: regDisplayName,
        password: regPass,
        city: regCity,
        state: regState,
      });
      navigate('/');
    } catch (err) {
      setError(err.message || 'Registration failed');
    }
    setLoading(false);
  };

  return (
    <div className="auth-page">
      <div className="auth-bg-effects">
        <div className="auth-orb orb-1" />
        <div className="auth-orb orb-2" />
        <div className="auth-orb orb-3" />
        <div className="auth-grid-overlay" />
        <div className="auth-scan-line" />
      </div>

      <AnimatePresence mode="wait">
        {showSplash ? (
          <motion.div className="splash-screen" key="splash" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.5 }}>
            <motion.div className="splash-logo" initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', duration: 1, delay: 0.2 }}>
              <span className="splash-kanji">絆</span>
            </motion.div>
            <motion.h1 className="splash-title" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.8 }}>
              KIZUNA
            </motion.h1>
            <motion.p className="splash-tagline" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.2 }}>
              Your City. Your People.
            </motion.p>
            <motion.div className="splash-loader" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 1, duration: 1.2, ease: 'easeInOut' }} />
          </motion.div>
        ) : (
          <motion.div className="auth-container" key="auth" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="auth-brand">
              <div className="auth-logo"><span className="splash-kanji" style={{ fontSize: '1.6rem' }}>絆</span></div>
              <h1 className="auth-title">KIZUNA</h1>
              <p className="auth-subtitle">Your City. Your People.</p>
            </div>

            <div className="auth-card glass-card">
              <div className="auth-tabs">
                <button className={`auth-tab ${mode === 'login' ? 'active' : ''}`} onClick={() => { setMode('login'); setStep(1); setError(''); }} id="tab-login">Login</button>
                <button className={`auth-tab ${mode === 'signup' ? 'active' : ''}`} onClick={() => { setMode('signup'); setStep(1); setError(''); }} id="tab-signup">Sign Up</button>
              </div>

              {mode === 'signup' && (
                <div className="auth-steps">
                  {[1, 2, 3].map(s => (
                    <div key={s} className={`auth-step ${step >= s ? 'active' : ''}`}>
                      <div className="step-dot">{step > s ? '✓' : s}</div>
                      <span>{s === 1 ? 'Account' : s === 2 ? 'Details' : 'Profile'}</span>
                    </div>
                  ))}
                </div>
              )}

              {error && (
                <motion.div className="auth-error" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
                  <AlertCircle size={16} /> {error}
                </motion.div>
              )}

              <form onSubmit={mode === 'login' ? handleLogin : handleRegister}>
                <AnimatePresence mode="wait">
                  {mode === 'login' && (
                    <motion.div key="login" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                      <div className="input-group">
                        <Mail size={18} className="input-icon" />
                        <input type="text" placeholder="Email, phone, or username" className="input-field auth-input" id="auth-email" value={loginId} onChange={e => setLoginId(e.target.value)} autoComplete="username" />
                      </div>
                      <div className="input-group">
                        <Lock size={18} className="input-icon" />
                        <input type={showPass ? 'text' : 'password'} placeholder="Password" className="input-field auth-input" id="auth-password" value={loginPass} onChange={e => setLoginPass(e.target.value)} autoComplete="current-password" />
                        <button type="button" className="input-toggle" onClick={() => setShowPass(!showPass)}>
                          {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '8px' }}>
                        Demo: akira@kizuna.test / kizuna123
                      </p>
                    </motion.div>
                  )}

                  {mode === 'signup' && step === 1 && (
                    <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                      <div className="input-group">
                        <Mail size={18} className="input-icon" />
                        <input type="email" placeholder="Email" className="input-field auth-input" id="auth-reg-email" value={regEmail} onChange={e => setRegEmail(e.target.value)} />
                      </div>
                      <div className="input-group">
                        <Phone size={18} className="input-icon" />
                        <input type="tel" placeholder="Phone (optional)" className="input-field auth-input" id="auth-reg-phone" value={regPhone} onChange={e => setRegPhone(e.target.value)} />
                      </div>
                      <div className="input-group">
                        <Lock size={18} className="input-icon" />
                        <input type={showPass ? 'text' : 'password'} placeholder="Password (8+ characters)" className="input-field auth-input" id="auth-reg-password" value={regPass} onChange={e => setRegPass(e.target.value)} />
                        <button type="button" className="input-toggle" onClick={() => setShowPass(!showPass)}>
                          {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {mode === 'signup' && step === 2 && (
                    <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                      <div className="input-group">
                        <User size={18} className="input-icon" />
                        <input type="text" placeholder="Display Name" className="input-field auth-input" id="auth-display-name" value={regDisplayName} onChange={e => setRegDisplayName(e.target.value)} />
                      </div>
                      <div className="input-group">
                        <User size={18} className="input-icon" />
                        <input type="text" placeholder="Username (letters, numbers, _)" className="input-field auth-input" id="auth-username" value={regUsername} onChange={e => setRegUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))} />
                      </div>
                    </motion.div>
                  )}

                  {mode === 'signup' && step === 3 && (
                    <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                      <div className="input-group">
                        <MapPin size={18} className="input-icon" />
                        <input type="text" placeholder="City (e.g., Surat)" className="input-field auth-input" id="auth-city" value={regCity} onChange={e => setRegCity(e.target.value)} />
                      </div>
                      <div className="input-group">
                        <MapPin size={18} className="input-icon" />
                        <input type="text" placeholder="State (e.g., Gujarat)" className="input-field auth-input" id="auth-state" value={regState} onChange={e => setRegState(e.target.value)} />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <button type="submit" className="btn btn-primary btn-lg auth-submit" id="auth-submit" disabled={loading}>
                  {loading ? 'Please wait...' : mode === 'login' ? 'Login' : step < 3 ? 'Continue' : 'Create Account'} {!loading && <ChevronRight size={18} />}
                </button>
              </form>

              <div className="auth-footer">
                <Shield size={14} />
                <span>Your data is encrypted and secure</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
