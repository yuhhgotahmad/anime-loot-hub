import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { loginUser, googleAuthLogin, setAuthSession } from '../services/api';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    /* global google */
    if (window.google?.accounts?.id) {
      google.accounts.id.initialize({
        client_id: "417190712399-99mckonbjdrifjttgugth5ri3734baih.apps.googleusercontent.com",
        callback: async (response) => {
          if (response?.credential) {
            try {
              const res = await googleAuthLogin({ credential: response.credential });
              setAuthSession(res.token, res.user);
              if (res.user.role === 'admin' || res.user.role === 'moderator') {
                navigate('/dashboard');
              } else {
                navigate('/');
              }
            } catch (err) {
              setAlert({ type: 'error', message: err.message });
            }
          }
        }
      });
      google.accounts.id.renderButton(
        document.getElementById('google-btn-container'),
        { theme: 'outline', size: 'large', width: '100%' }
      );
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setAlert(null);
    try {
      const res = await loginUser({ email, password });
      setAuthSession(res.token, res.user);
      if (res.user.role === 'admin' || res.user.role === 'moderator') {
        navigate('/dashboard');
      } else {
        navigate('/');
      }
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Navbar />

      <div style={{ maxWidth: '440px', margin: '4rem auto', padding: '2rem', background: 'rgba(14, 21, 42, 0.65)', border: '1px solid rgba(255, 255, 255, 0.12)', borderRadius: '24px', backdropFilter: 'blur(20px)' }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 900, color: '#F8FAFC', textAlign: 'center', marginBottom: '0.4rem' }}>
          Welcome Back
        </h1>
        <p style={{ color: '#94A3B8', textAlign: 'center', fontSize: '0.875rem', marginBottom: '1.75rem' }}>
          Log in to manage items and participate in live trading.
        </p>

        {alert && (
          <div className={`alert-box active ${alert.type === 'success' ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: '1.25rem' }}>
            <span className="alert-content">{alert.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input 
              type="email" 
              className="form-input" 
              placeholder="name@example.com" 
              value={email} 
              onChange={e => setEmail(e.target.value)} 
              required 
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input 
              type="password" 
              className="form-input" 
              placeholder="••••••••" 
              value={password} 
              onChange={e => setPassword(e.target.value)} 
              required 
            />
          </div>

          <button 
            type="submit" 
            disabled={loading} 
            className="btn-action-3d" 
            style={{ width: '100%', marginTop: '0.75rem', padding: '0.85rem', justifyContent: 'center' }}
          >
            {loading ? 'Verifying...' : 'Sign In'}
          </button>
        </form>

        <div style={{ margin: '1.5rem 0', textAlign: 'center', color: '#64748B', fontSize: '0.8rem', position: 'relative' }}>
          <span>OR CONTINUE WITH</span>
        </div>

        <div id="google-btn-container" style={{ width: '100%', display: 'flex', justifyContent: 'center' }}></div>

        <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.85rem', color: '#94A3B8' }}>
          Don't have an account? <Link to="/signup" style={{ color: '#00F0FF', fontWeight: 700 }}>Sign up</Link>
        </p>
      </div>
    </div>
  );
}
