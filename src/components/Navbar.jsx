import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getCurrentUser, clearAuthSession } from '../services/api';

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState(getCurrentUser());
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [userStats, setUserStats] = useState({ totalTrades: 0, activeTrades: 0, totalItems: 0 });
  const dropdownRef = useRef(null);

  useEffect(() => {
    const current = getCurrentUser();
    setUser(current);

    // Fetch initial profile stats from MongoDB if logged in
    if (current && current.email) {
      fetch(`/api/users/profile?email=${encodeURIComponent(current.email)}`)
        .then(res => res.json())
        .then(data => {
          if (data?.success && data?.stats) {
            setUserStats(data.stats);
          }
        })
        .catch(() => {});
    }

    // Close dropdown on outside click
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleDropdown = () => {
    const nextState = !dropdownOpen;
    setDropdownOpen(nextState);
    if (nextState && user?.email) {
      // Refresh stats on opening
      fetch(`/api/users/profile?email=${encodeURIComponent(user.email)}`)
        .then(res => res.json())
        .then(data => {
          if (data?.success && data?.stats) {
            setUserStats(data.stats);
          }
        })
        .catch(() => {});
    }
  };

  const handleLogout = () => {
    clearAuthSession();
    setUser(null);
    setDropdownOpen(false);
    navigate('/login');
  };

  const displayName = user?.fullName || user?.name || (user?.email ? user.email.split('@')[0] : 'Wolf X');
  const initial = displayName.charAt(0).toUpperCase() || 'W';
  const role = (user?.role || 'user').toLowerCase();
  const isStaff = role === 'admin' || role === 'moderator';

  return (
    <header className="home-header">
      {/* Brand Logo */}
      <Link to="/" className="dash-brand" aria-label="Anime Loot Hub">
        <img src="/logo.png" alt="Anime Loot Hub" className="brand-logo-img" />
      </Link>

      {/* Main Navigation Links */}
      <nav className="home-nav-links">
        <Link 
          to="/loot-items" 
          id="nav-loot-items"
          className={`home-nav-link ${location.pathname === '/' || location.pathname === '/loot-items' ? 'active' : ''}`}
        >
          Loot Items
        </Link>
        <Link 
          to="/values" 
          id="nav-values"
          className={`home-nav-link ${location.pathname === '/values' ? 'active' : ''}`}
        >
          Values
        </Link>
        <Link 
          to="/trade" 
          id="nav-trade"
          className={`home-nav-link ${location.pathname === '/trade' ? 'active' : ''}`}
        >
          Trade
        </Link>
        {isStaff && (
          <Link 
            to="/dashboard/item-manager" 
            id="nav-dashboard"
            className={`home-nav-link ${location.pathname.startsWith('/dashboard') ? 'active' : ''}`}
          >
            Dashboard
          </Link>
        )}
      </nav>

      {/* Right Auth / User Area */}
      <div id="home-auth-area" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
        {user ? (
          <div ref={dropdownRef} style={{ position: 'relative' }}>
            {/* User Info Badge (Clickable) */}
            <div 
              id="btn-user-profile-badge" 
              role="button" 
              tabIndex={0} 
              aria-haspopup="true" 
              aria-expanded={dropdownOpen} 
              onClick={toggleDropdown}
              title="Click to view profile & trading stats"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.55rem',
                cursor: 'pointer',
                padding: '0.25rem 0.65rem',
                borderRadius: '999px',
                transition: 'all 0.15s ease',
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                userSelect: 'none'
              }}
            >
              <span style={{
                width: '30px',
                height: '30px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #00d2ff 0%, #3a7bd5 100%)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 900,
                fontSize: '0.95rem',
                color: '#060810',
                boxShadow: '0 0 10px rgba(0, 210, 255, 0.45)',
                flexShrink: 0
              }}>
                {initial}
              </span>
              <span style={{ fontWeight: 800, fontSize: '0.925rem', color: '#FFFFFF', letterSpacing: '-0.01em' }}>
                {displayName}
              </span>
              <span className={`role-pill ${role} header-role-pill`}>
                {role.toUpperCase()}
              </span>
              <svg 
                viewBox="0 0 24 24" 
                width="13" 
                height="13" 
                fill="none" 
                stroke="#94A3B8" 
                strokeWidth="2.5" 
                style={{ 
                  marginLeft: '2px', 
                  transition: 'transform 0.2s',
                  transform: dropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)'
                }}
              >
                <path d="M6 9l6 6 6-6"></path>
              </svg>
            </div>

            {/* Profile & Stats Dropdown Card */}
            {dropdownOpen && (
              <div 
                id="user-profile-dropdown-card" 
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 10px)',
                  right: 0,
                  width: '330px',
                  background: '#0B0F19',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  borderRadius: '16px',
                  boxShadow: '0 20px 45px rgba(0, 0, 0, 0.85), 0 0 25px rgba(0, 210, 255, 0.2)',
                  backdropFilter: 'blur(24px)',
                  padding: '1.25rem',
                  zIndex: 1000,
                  boxSizing: 'border-box',
                  textAlign: 'left'
                }}
              >
                {/* User Header Info */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '0.85rem' }}>
                  <span style={{
                    width: '46px',
                    height: '46px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #00d2ff 0%, #3a7bd5 100%)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 900,
                    fontSize: '1.35rem',
                    color: '#060810',
                    boxShadow: '0 0 14px rgba(0, 210, 255, 0.5)',
                    flexShrink: 0
                  }}>
                    {initial}
                  </span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#FFFFFF', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {displayName}
                    </div>
                    <div style={{ fontSize: '0.785rem', color: '#94A3B8', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>📧</span> <span>{user.email || 'No email'}</span>
                    </div>
                    <span className={`role-pill ${role} header-role-pill`} style={{ marginTop: '4px', display: 'inline-block' }}>
                      {role.toUpperCase()}
                    </span>
                  </div>
                </div>

                {/* Divider */}
                <div style={{ height: '1px', background: 'rgba(255, 255, 255, 0.08)', margin: '0.85rem 0' }}></div>

                {/* Live Trading & Catalog Stats Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem', marginBottom: '0.85rem' }}>
                  <div style={{ background: '#131927', border: '1px solid #1E293B', borderRadius: '10px', padding: '0.6rem 0.75rem' }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                      Total Trades
                    </span>
                    <span style={{ fontSize: '1.2rem', fontWeight: 900, color: '#00F0FF', display: 'block', marginTop: '2px' }}>
                      {userStats.totalTrades}
                    </span>
                  </div>
                  <div style={{ background: '#131927', border: '1px solid #1E293B', borderRadius: '10px', padding: '0.6rem 0.75rem' }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                      Active Floor
                    </span>
                    <span style={{ fontSize: '1.2rem', fontWeight: 900, color: '#10B981', display: 'block', marginTop: '2px' }}>
                      {userStats.activeTrades}
                    </span>
                  </div>
                  <div style={{ background: '#131927', border: '1px solid #1E293B', borderRadius: '10px', padding: '0.6rem 0.75rem' }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                      Items Posted
                    </span>
                    <span style={{ fontSize: '1.2rem', fontWeight: 900, color: '#F59E0B', display: 'block', marginTop: '2px' }}>
                      {userStats.totalItems}
                    </span>
                  </div>
                  <div style={{ background: '#131927', border: '1px solid #1E293B', borderRadius: '10px', padding: '0.6rem 0.75rem' }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                      Account
                    </span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#60A5FA', display: 'block', marginTop: '4px' }}>
                      ACTIVE
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <Link 
                  to="/trade" 
                  onClick={() => setDropdownOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    width: '100%',
                    boxSizing: 'border-box',
                    textAlign: 'center',
                    background: '#131927',
                    border: '1px solid #1E293B',
                    borderRadius: '8px',
                    padding: '0.55rem',
                    color: '#93C5FD',
                    fontSize: '0.825rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    marginBottom: '0.5rem',
                    transition: 'background 0.15s ease'
                  }}
                >
                  <span>🔄</span> Live Trading Floor &rarr;
                </Link>
                <button 
                  type="button" 
                  onClick={handleLogout} 
                  className="btn-logout" 
                  style={{ width: '100%', padding: '0.55rem', fontSize: '0.825rem', margin: 0 }}
                >
                  Logout
                </button>
              </div>
            )}
          </div>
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
