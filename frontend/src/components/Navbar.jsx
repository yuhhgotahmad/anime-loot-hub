import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getCurrentUser, clearAuthSession } from '../services/api';

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = getCurrentUser();

  const handleLogout = () => {
    clearAuthSession();
    navigate('/');
    window.location.reload();
  };

  const role = (user?.role || 'user').toLowerCase();
  const isStaff = user && (role === 'admin' || role === 'moderator');
  const avatarUrl = user?.avatar || '/robot_avatar.svg';

  return (
    <header className="home-header">
      <Link to="/" className="dash-brand" aria-label="Anime Loot Hub">
        <img src="/logo.png" alt="Anime Loot Hub" className="brand-logo-img" />
      </Link>

      <nav className="home-nav-links">
        <Link 
          to="/loot-items" 
          id="nav-loot-items"
          className="home-nav-link"
        >
          Loot Items
        </Link>
        <Link 
          to="/values" 
          id="nav-values"
          className="home-nav-link"
        >
          Values
        </Link>
      </nav>

      <div id="home-auth-area" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
        {user ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <img 
                src={avatarUrl} 
                onError={(e) => { e.target.onerror = null; e.target.src = '/robot_avatar.svg'; }}
                alt={user.fullName || user.name || 'User'} 
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  border: '1.5px solid #818cf8',
                  objectFit: 'cover',
                  background: '#0f172a',
                  flexShrink: 0,
                  boxShadow: '0 0 8px rgba(129, 140, 248, 0.35)'
                }}
              />
              <span className={`role-pill ${role} header-role-pill`}>
                {role.toUpperCase()}
              </span>
            </div>

            {isStaff && (
              <Link 
                to="/dashboard/item-manager" 
                className="btn-action-3d header-btn" 
                style={{ textDecoration: 'none' }}
              >
                ⚙️ Dashboard
              </Link>
            )}

            <button 
              type="button" 
              onClick={handleLogout} 
              className="btn-logout header-btn"
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="btn-secondary header-btn" style={{ textDecoration: 'none' }}>
              Sign In
            </Link>
            <Link to="/signup" className="btn-action-3d header-btn" style={{ textDecoration: 'none' }}>
              Sign Up
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
