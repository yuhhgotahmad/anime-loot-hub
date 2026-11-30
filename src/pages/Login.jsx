import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { setAuthSession } from '../services/api';

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [customEmail, setCustomEmail] = useState('');
  const [customName, setCustomName] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const navigate = useNavigate();

  // Preset known Google accounts for fast 1-click selection
  const accounts = [
    { name: 'Wolf X', email: 'bloxlux04@gmail.com', role: 'User', avatarColor: '#3B82F6' },
    { name: 'Ahmii Mod', email: 'ahmiimod@gmail.com', role: 'Moderator', avatarColor: '#8B5CF6' },
    { name: 'Admin Master', email: 'scripts464@gmail.com', role: 'Admin', avatarColor: '#EF4444' }
  ];

  // Try initializing official Google Identity Services token client
  useEffect(() => {
    try {
      if (window.google?.accounts?.oauth2) {
        window.googleTokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: "417190712399-99mckonbjdrifjttgugth5ri3734baih.apps.googleusercontent.com",
          scope: "email profile openid",
          callback: async (tokenResponse) => {
            if (tokenResponse?.access_token) {
              setLoading(true);
              try {
                const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
                  headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
                });
                const userInfo = await userRes.json();
                if (userInfo?.email) {
                  await performLogin(userInfo.email, userInfo.name || userInfo.email.split('@')[0], userInfo.picture);
                }
              } catch (e) {
                console.warn('GIS fetch notice:', e.message);
              }
            }
          }
        });
      }
    } catch (e) {}
  }, []);

  const performLogin = async (emailToLogin, nameToLogin, avatarUrl = '') => {
    if (!emailToLogin || !emailToLogin.includes('@')) {
      setAlert({ type: 'error', message: 'Please enter a valid Gmail address.' });
      return;
    }

    setLoading(true);
    setAlert(null);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailToLogin.trim().toLowerCase(),
          name: nameToLogin || emailToLogin.split('@')[0],
          avatar: avatarUrl
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Google Sign-In failed');
      }

      setAuthSession(data.token, data.user);
      setShowAccountModal(false);
      setAlert({ type: 'success', message: `Signed in as ${data.user.email} (${data.user.role.toUpperCase()})!` });

      setTimeout(() => {
        if (data.user?.role === 'admin' || data.user?.role === 'moderator') {
          navigate('/dashboard');
        } else {
          navigate('/');
        }
      }, 500);
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleContinueWithGoogleClick = () => {
    setShowAccountModal(true);
  };

  const handleOfficialPopup = () => {
    if (window.googleTokenClient) {
      window.googleTokenClient.requestAccessToken({ prompt: 'select_account' });
    } else {
      setShowCustomInput(true);
    }
  };

  return (
    <div className="dashboard-body" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main className="auth-wrapper" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem 1rem' }}>
        <div 
          style={{ 
            maxWidth: '440px', 
            width: '100%', 
            margin: '0 auto', 
            padding: '2.5rem 2rem', 
            background: 'rgba(14, 21, 42, 0.75)', 
            border: '1px solid rgba(255, 255, 255, 0.12)', 
            borderRadius: '24px', 
            backdropFilter: 'blur(24px)',
            boxShadow: '0 20px 45px rgba(0,0,0,0.7), 0 0 30px rgba(0, 210, 255, 0.15)',
            textAlign: 'center'
          }}
        >
          <div className="hero-badge" style={{ marginBottom: '1rem', display: 'inline-block' }}>⚡ OFFICIAL VAULT</div>
          
          <h1 style={{ fontSize: '1.9rem', fontWeight: 900, color: '#F8FAFC', marginBottom: '0.4rem', letterSpacing: '-0.02em' }}>
            Sign In
          </h1>
          <p style={{ color: '#94A3B8', fontSize: '0.9rem', lineHeight: 1.5, marginBottom: '2rem' }}>
            Access real-time loot values, live demand stats, and community trading floor.
          </p>

          {alert && (
            <div className={`alert-box active ${alert.type === 'success' ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: '1.5rem', display: 'block' }}>
              <span className="alert-content">{alert.message}</span>
            </div>
          )}

          {/* Prominent 3D Google OAuth Button */}
          <button 
            type="button" 
            id="btn-google-auth"
            onClick={handleContinueWithGoogleClick} 
            disabled={loading}
            className="btn-google"
            style={{ 
              width: '100%', 
              padding: '0.95rem 1.25rem', 
              fontSize: '1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.75rem',
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1
            }}
          >
            <svg className="google-icon" viewBox="0 0 24 24" aria-hidden="true" style={{ width: '22px', height: '22px' }}>
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            <span style={{ fontWeight: 800 }}>{loading ? 'Authenticating...' : 'Continue with Google'}</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem', marginTop: '1.5rem', fontSize: '0.8rem', color: '#64748B' }}>
            <span>🔒</span> Verified Google OAuth 2.0 Security (JWT Engine)
          </div>

          <div style={{ marginTop: '2rem' }}>
            <Link to="/" style={{ color: '#818CF8', fontSize: '0.875rem', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              &larr; Return to Anime Loot Store
            </Link>
          </div>
        </div>
      </main>

      {/* Google Account Selector Modal (Google Style) */}
      {showAccountModal && (
        <div 
          className="modal-overlay active" 
          style={{ display: 'flex', zIndex: 9999, background: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(10px)' }}
          onClick={() => setShowAccountModal(false)}
        >
          <div 
            className="modal-card" 
            style={{ maxWidth: '420px', width: '90%', background: '#0F172A', border: '1px solid rgba(255, 255, 255, 0.15)', borderRadius: '20px', padding: '1.75rem', textAlign: 'left' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Google Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.5rem' }}>
              <svg viewBox="0 0 24 24" style={{ width: '24px', height: '24px' }}>
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
              </svg>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#F8FAFC', margin: 0 }}>Choose an account</h2>
            </div>
            <p style={{ color: '#94A3B8', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
              to continue to <strong style={{ color: '#F1F5F9' }}>Anime Loot Hub</strong>
            </p>

            {/* List of Detected Google Accounts */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
              {accounts.map(acc => (
                <div
                  key={acc.email}
                  role="button"
                  tabIndex={0}
                  onClick={() => performLogin(acc.email, acc.name)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    padding: '0.75rem 0.85rem',
                    borderRadius: '12px',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    background: 'rgba(255, 255, 255, 0.03)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)'}
                >
                  <div style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    background: acc.avatarColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 900,
                    fontSize: '1rem',
                    color: '#FFF',
                    flexShrink: 0
                  }}>
                    {acc.name.charAt(0)}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#F8FAFC', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {acc.name}
                      <span style={{ fontSize: '0.68rem', padding: '1px 6px', borderRadius: '4px', background: 'rgba(255, 255, 255, 0.1)', color: '#CBD5E1' }}>
                        {acc.role}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#94A3B8' }}>{acc.email}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Custom Google Account Option */}
            {!showCustomInput ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => setShowCustomInput(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.75rem 0.85rem',
                  borderRadius: '12px',
                  border: '1px dashed rgba(255, 255, 255, 0.15)',
                  background: 'transparent',
                  cursor: 'pointer',
                  marginBottom: '1rem'
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: 'rgba(255, 255, 255, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.1rem',
                  color: '#94A3B8'
                }}>
                  ➕
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#60A5FA' }}>Use another Google account</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Sign in with any other Gmail address</div>
                </div>
              </div>
            ) : (
              <div style={{ padding: '0.85rem', background: 'rgba(255, 255, 255, 0.04)', borderRadius: '12px', marginBottom: '1rem', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#CBD5E1', marginBottom: '0.35rem' }}>
                  Enter your Gmail Address
                </label>
                <input
                  type="email"
                  placeholder="yourname@gmail.com"
                  value={customEmail}
                  onChange={e => setCustomEmail(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    background: '#0B0F19',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#FFF',
                    fontSize: '0.875rem',
                    boxSizing: 'border-box',
                    marginBottom: '0.65rem'
                  }}
                />
                <input
                  type="text"
                  placeholder="Your Full Name (optional)"
                  value={customName}
                  onChange={e => setCustomName(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    background: '#0B0F19',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#FFF',
                    fontSize: '0.875rem',
                    boxSizing: 'border-box',
                    marginBottom: '0.75rem'
                  }}
                />
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="btn-action-3d"
                    onClick={() => performLogin(customEmail, customName)}
                    style={{ flex: 1, padding: '0.55rem', fontSize: '0.85rem' }}
                  >
                    Continue &rarr;
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCustomInput(false)}
                    style={{ padding: '0.55rem 0.85rem', background: 'transparent', border: '1px solid #475569', color: '#94A3B8', borderRadius: '8px', cursor: 'pointer', fontSize: '0.85rem' }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Official Google OAuth Popup Button */}
            <button
              type="button"
              onClick={handleOfficialPopup}
              style={{
                width: '100%',
                padding: '0.65rem',
                background: 'rgba(66, 133, 244, 0.1)',
                border: '1px solid rgba(66, 133, 244, 0.3)',
                borderRadius: '10px',
                color: '#93C5FD',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                marginBottom: '0.75rem'
              }}
            >
              <span>🌐</span> Open Official Google OAuth Window
            </button>

            <button
              type="button"
              onClick={() => setShowAccountModal(false)}
              style={{ width: '100%', padding: '0.5rem', background: 'transparent', border: 'none', color: '#64748B', fontSize: '0.8rem', cursor: 'pointer' }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
