import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { registerUser, setAuthSession } from '../services/api';

export default function Signup() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setAlert({ type: 'error', message: 'Passwords do not match!' });
      return;
    }

    setLoading(true);
    setAlert(null);
    try {
      const res = await registerUser({ fullName, email, password, confirmPassword });
      setAuthSession(res.token, res.user);
      navigate('/');
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Navbar />

      <div style={{ maxWidth: '440px', margin: '3.5rem auto', padding: '2rem', background: 'rgba(14, 21, 42, 0.65)', border: '1px solid rgba(255, 255, 255, 0.12)', borderRadius: '24px', backdropFilter: 'blur(20px)' }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 900, color: '#F8FAFC', textAlign: 'center', marginBottom: '0.4rem' }}>
          Create Account
        </h1>
        <p style={{ color: '#94A3B8', textAlign: 'center', fontSize: '0.875rem', marginBottom: '1.75rem' }}>
          Join the community to trade anime loot and pets.
        </p>

        {alert && (
          <div className={`alert-box active ${alert.type === 'success' ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: '1.25rem' }}>
            <span className="alert-content">{alert.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. Shadow Trader" 
              value={fullName} 
              onChange={e => setFullName(e.target.value)} 
              required 
            />
          </div>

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
            <label className="form-label">Password (Min 8 chars)</label>
            <input 
              type="password" 
              className="form-input" 
              placeholder="••••••••" 
              value={password} 
              onChange={e => setPassword(e.target.value)} 
              required 
            />
          </div>

          <div className="form-group">
            <label className="form-label">Confirm Password</label>
            <input 
              type="password" 
              className="form-input" 
              placeholder="••••••••" 
              value={confirmPassword} 
              onChange={e => setConfirmPassword(e.target.value)} 
              required 
            />
          </div>

          <button 
            type="submit" 
            disabled={loading} 
            className="btn-action-3d" 
            style={{ width: '100%', marginTop: '0.75rem', padding: '0.85rem', justifyContent: 'center' }}
          >
            {loading ? 'Creating...' : 'Create Account'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.85rem', color: '#94A3B8' }}>
          Already have an account? <Link to="/login" style={{ color: '#00F0FF', fontWeight: 700 }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
