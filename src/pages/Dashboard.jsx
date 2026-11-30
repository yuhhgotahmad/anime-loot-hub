import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';
import AddItemModal from '../components/AddItemModal';
import {
  getCurrentUser,
  fetchItems,
  fetchPendingItems,
  approveItem,
  rejectItem,
  deleteItem,
  fetchPendingTrades,
  approveTrade,
  rejectTrade,
  deleteTrade,
  fetchAllUsers,
  updateUserStatus,
  updateUserRole,
  deleteUserAccount
} from '../services/api';

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState('review-items');
  const [items, setItems] = useState([]);
  const [pendingItems, setPendingItems] = useState([]);
  const [pendingTrades, setPendingTrades] = useState([]);
  const [users, setUsers] = useState([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [alert, setAlert] = useState(null);

  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = getCurrentUser();

  const loadAll = async () => {
    try {
      const [iData, piData, ptData, uData] = await Promise.allSettled([
        fetchItems('approved'),
        fetchPendingItems(),
        fetchPendingTrades(),
        fetchAllUsers()
      ]);
      if (iData.status === 'fulfilled' && iData.value) setItems(iData.value.items || []);
      if (piData.status === 'fulfilled' && piData.value) setPendingItems(piData.value.items || []);
      if (ptData.status === 'fulfilled' && ptData.value) setPendingTrades(ptData.value.trades || []);
      if (uData.status === 'fulfilled' && uData.value) setUsers(uData.value.users || []);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    }
  };

  useEffect(() => {
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'moderator')) {
      alert('Access Denied: Staff permissions required.');
      navigate('/login');
      return;
    }

    if (location.pathname.includes('review-trades')) setActiveTab('review-trades');
    else if (location.pathname.includes('review-items')) setActiveTab('review-items');
    else if (location.pathname.includes('user-management')) setActiveTab('user-management');
    else if (location.pathname.includes('item-manager')) setActiveTab('item-manager');
    else setActiveTab('review-items'); // Default to review-items so pending items show immediately!

    loadAll();
  }, [location.pathname]);

  const isAdmin = currentUser?.role === 'admin';

  // Handlers for Items
  const handleApproveItem = async (id, name) => {
    if (!window.confirm(`Approve "${name}" and publish to live store?`)) return;
    try {
      await approveItem(id, { requesterRole: currentUser.role, requesterEmail: currentUser.email });
      setAlert({ type: 'success', message: `Item "${name}" approved and published to live catalog!` });
      loadAll();
    } catch (err) { setAlert({ type: 'error', message: err.message }); }
  };

  const handleRejectItem = async (id, name) => {
    if (!window.confirm(`Reject and delete "${name}"?`)) return;
    try {
      await rejectItem(id, { requesterRole: currentUser.role, requesterEmail: currentUser.email });
      setAlert({ type: 'success', message: `Item "${name}" rejected and removed.` });
      loadAll();
    } catch (err) { setAlert({ type: 'error', message: err.message }); }
  };

  const handleDeleteItem = async (id, name) => {
    if (!window.confirm(`Delete item "${name}" from store catalog?`)) return;
    try {
      await deleteItem(id);
      setAlert({ type: 'success', message: `Item "${name}" deleted.` });
      loadAll();
    } catch (err) { setAlert({ type: 'error', message: err.message }); }
  };

  // Handlers for Trades
  const handleApproveTrade = async (tradeId) => {
    if (!window.confirm(`Approve trade ${tradeId} to publish live?`)) return;
    try {
      await approveTrade(tradeId, { requesterRole: currentUser.role, requesterEmail: currentUser.email });
      setAlert({ type: 'success', message: `Trade ${tradeId} approved and live on floor!` });
      loadAll();
    } catch (err) { setAlert({ type: 'error', message: err.message }); }
  };

  const handleRejectTrade = async (tradeId) => {
    if (!window.confirm(`Reject trade ${tradeId}?`)) return;
    try {
      await rejectTrade(tradeId, { requesterRole: currentUser.role, requesterEmail: currentUser.email });
      setAlert({ type: 'success', message: `Trade ${tradeId} rejected.` });
      loadAll();
    } catch (err) { setAlert({ type: 'error', message: err.message }); }
  };

  const handleDeleteTrade = async (tradeId) => {
    if (!isAdmin) {
      alert('Access Denied: Only Admin can delete trades from database! Moderators can only Accept or Reject trade reviews.');
      return;
    }
    if (!window.confirm(`ADMIN ACTION: Permanently delete trade ${tradeId} from database?`)) return;
    try {
      await deleteTrade(tradeId, { requesterRole: currentUser.role, requesterEmail: currentUser.email });
      setAlert({ type: 'success', message: `Trade ${tradeId} permanently deleted.` });
      loadAll();
    } catch (err) { setAlert({ type: 'error', message: err.message }); }
  };

  // Handlers for Users
  const handleToggleUserStatus = async (user) => {
    try {
      await updateUserStatus(user._id, !user.isActive);
      setAlert({ type: 'success', message: `User ${user.email} status updated.` });
      loadAll();
    } catch (err) { setAlert({ type: 'error', message: err.message }); }
  };

  const handleChangeRole = async (user, newRole) => {
    if (!isAdmin) {
      alert('Only Admin accounts can change roles.');
      return;
    }
    try {
      await updateUserRole(user._id, newRole);
      setAlert({ type: 'success', message: `User ${user.email} role updated to ${newRole}.` });
      loadAll();
    } catch (err) { setAlert({ type: 'error', message: err.message }); }
  };

  const handleDeleteUser = async (user) => {
    if (!isAdmin) {
      alert('Moderator Mode: User deletion is strictly reserved for Admin accounts.');
      return;
    }
    if (!window.confirm(`Permanently delete account ${user.email}?`)) return;
    try {
      await deleteUserAccount(user._id);
      setAlert({ type: 'success', message: `User ${user.email} deleted.` });
      loadAll();
    } catch (err) { setAlert({ type: 'error', message: err.message }); }
  };

  const getCleanImg = (img) => {
    if (!img) return '/logo.png';
    if (img.startsWith('http') || img.startsWith('data:')) return img;
    return `/${img.replace(/^\/+/, '')}`;
  };

  return (
    <div className="dashboard-body" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      {/* Main Dashboard Layout Shell (Side by Side Flex) */}
      <div 
        className="dash-shell" 
        style={{ 
          display: 'flex', 
          flexDirection: 'row', 
          flex: 1, 
          minHeight: 'calc(100vh - 65px)', 
          width: '100%', 
          boxSizing: 'border-box' 
        }}
      >
        {/* Left Sidebar */}
        <aside 
          className="dash-sidebar" 
          style={{ 
            width: '260px', 
            flexShrink: 0, 
            background: '#0E1322', 
            borderRight: '1.5px solid #1C2436', 
            padding: '1.5rem 1rem', 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '0.5rem', 
            boxSizing: 'border-box' 
          }}
        >
          <div className="sidebar-heading" style={{ color: '#64748B', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', padding: '0.25rem 0.5rem' }}>
            Staff Panel ({currentUser?.role?.toUpperCase()})
          </div>

          <button 
            type="button" 
            className={`sidebar-link ${activeTab === 'review-items' ? 'active' : ''}`}
            onClick={() => setActiveTab('review-items')}
            style={{ cursor: 'pointer' }}
          >
            <span>📋 Review Items</span>
            {pendingItems.length > 0 && (
              <span className="badge-pending-count" style={{ background: '#F59E0B', color: '#000', fontWeight: 900, borderRadius: '999px', padding: '2px 8px', fontSize: '0.75rem', marginLeft: 'auto' }}>
                {pendingItems.length}
              </span>
            )}
          </button>

          <button 
            type="button" 
            className={`sidebar-link ${activeTab === 'review-trades' ? 'active' : ''}`}
            onClick={() => setActiveTab('review-trades')}
            style={{ cursor: 'pointer' }}
          >
            <span>🔄 Review Trades</span>
            {pendingTrades.length > 0 && (
              <span className="badge-pending-count" style={{ background: '#6366F1', color: '#fff', fontWeight: 900, borderRadius: '999px', padding: '2px 8px', fontSize: '0.75rem', marginLeft: 'auto' }}>
                {pendingTrades.length}
              </span>
            )}
          </button>

          <button 
            type="button" 
            className={`sidebar-link ${activeTab === 'item-manager' ? 'active' : ''}`}
            onClick={() => setActiveTab('item-manager')}
            style={{ cursor: 'pointer' }}
          >
            <span>💎 Item Manager</span>
          </button>

          <button 
            type="button" 
            className={`sidebar-link ${activeTab === 'user-management' ? 'active' : ''}`}
            onClick={() => setActiveTab('user-management')}
            style={{ cursor: 'pointer' }}
          >
            <span>👥 User Management</span>
          </button>
        </aside>

        {/* Right Main Content Area */}
        <main 
          className="dash-main" 
          style={{ 
            flex: 1, 
            padding: '2rem', 
            minWidth: 0, 
            overflowY: 'auto', 
            background: 'transparent', 
            boxSizing: 'border-box' 
          }}
        >
          {alert && (
            <div className={`alert-box active ${alert.type === 'success' ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: '1.5rem', display: 'block' }}>
              <span className="alert-content">{alert.message}</span>
            </div>
          )}

          {/* ========================================== */}
          {/* TAB 1: REVIEW ITEMS (PENDING QUEUE) */}
          {/* ========================================== */}
          {activeTab === 'review-items' && (
            <section>
              <div className="dash-section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h1 className="dash-title" style={{ fontSize: '1.75rem', fontWeight: 900, color: '#F8FAFC', letterSpacing: '-0.02em', margin: 0 }}>
                    Review Items Queue ({pendingItems.length})
                  </h1>
                  <p className="dash-subtitle" style={{ fontSize: '0.9rem', color: '#94A3B8', marginTop: '0.35rem' }}>
                    User-submitted loot items waiting for Admin or Moderator review &amp; approval.
                  </p>
                </div>
                <button 
                  type="button" 
                  onClick={loadAll} 
                  className="btn-action-3d" 
                  style={{ padding: '0.55rem 1.15rem', fontSize: '0.85rem' }}
                >
                  🔄 Refresh Queue
                </button>
              </div>

              {pendingItems.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '4rem 2rem', background: 'rgba(14, 21, 42, 0.45)', border: '1.5px dashed rgba(255, 255, 255, 0.15)', borderRadius: '20px' }}>
                  <div style={{ fontSize: '2.8rem' }}>🎉</div>
                  <h3 style={{ fontWeight: 800, color: '#F8FAFC', fontSize: '1.25rem', marginTop: '0.5rem' }}>No items pending review!</h3>
                  <p style={{ color: '#94A3B8', fontSize: '0.875rem' }}>All user item submissions have been approved or published.</p>
                </div>
              ) : (
                <div className="items-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1.5rem' }}>
                  {pendingItems.map(item => (
                    <div 
                      key={item._id} 
                      className="item-card-3d" 
                      style={{ 
                        border: '1.5px solid rgba(245, 158, 11, 0.65)', 
                        background: 'rgba(14, 21, 42, 0.75)', 
                        borderRadius: '20px', 
                        overflow: 'hidden', 
                        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5), 0 0 20px rgba(245, 158, 11, 0.15)' 
                      }}
                    >
                      <div className="item-image-wrap" style={{ position: 'relative', height: '200px', background: '#090D1A', overflow: 'hidden' }}>
                        <span className="item-rarity-badge" style={{ background: '#F59E0B', color: '#000', fontWeight: 900, position: 'absolute', top: '12px', left: '12px', zIndex: 2, padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem' }}>
                          PENDING REVIEW
                        </span>
                        <img 
                          className="item-image" 
                          src={getCleanImg(item.image)} 
                          alt={item.name} 
                          onError={(e) => { e.target.src = '/logo.png'; }} 
                          style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '1rem' }}
                        />
                      </div>
                      <div className="item-card-body" style={{ padding: '1.25rem' }}>
                        <span className="item-category-tag" style={{ color: '#60A5FA', fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase' }}>
                          {item.category || 'Weapon'} &bull; Demand: {item.demand || 'High'}
                        </span>
                        <h3 className="item-name" style={{ fontSize: '1.15rem', fontWeight: 800, color: '#FFF', margin: '0.4rem 0 0.85rem 0' }}>
                          {item.name}
                        </h3>
                        <div className="item-value-box" style={{ background: 'rgba(255, 255, 255, 0.04)', padding: '0.65rem 0.85rem', borderRadius: '10px', marginBottom: '0.85rem' }}>
                          <span className="item-value-label" style={{ fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', display: 'block' }}>Proposed Value</span>
                          <span className="item-value-num" style={{ fontSize: '1.2rem', fontWeight: 900, color: '#00F0FF' }}>
                            💎 {Number(item.value || 0).toLocaleString()}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#94A3B8', marginBottom: '1rem' }}>
                          Submitted by: <strong style={{ color: '#E2E8F0' }}>{item.submittedByEmail || 'Community Trader'}</strong>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                          <button 
                            type="button" 
                            onClick={() => handleApproveItem(item._id, item.name)} 
                            className="btn-approve-item"
                            style={{ 
                              padding: '0.65rem', 
                              borderRadius: '8px', 
                              fontWeight: 800, 
                              fontSize: '0.85rem', 
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px'
                            }}
                          >
                            <span>✓</span> Approve
                          </button>
                          <button 
                            type="button" 
                            onClick={() => handleRejectItem(item._id, item.name)} 
                            className="btn-reject-item"
                            style={{ 
                              padding: '0.65rem', 
                              borderRadius: '8px', 
                              fontWeight: 800, 
                              fontSize: '0.85rem', 
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px'
                            }}
                          >
                            <span>✕</span> Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ========================================== */}
          {/* TAB 2: REVIEW TRADES */}
          {/* ========================================== */}
          {activeTab === 'review-trades' && (
            <section>
              <div className="dash-section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h1 className="dash-title" style={{ fontSize: '1.75rem', fontWeight: 900, color: '#F8FAFC', margin: 0 }}>
                    Review Community Trades ({pendingTrades.length})
                  </h1>
                  <p className="dash-subtitle" style={{ fontSize: '0.9rem', color: '#94A3B8', marginTop: '0.35rem' }}>
                    User-submitted trade offers waiting for Admin or Moderator approval.
                  </p>
                </div>
                <button type="button" onClick={loadAll} className="btn-action-3d" style={{ padding: '0.55rem 1.15rem', fontSize: '0.85rem' }}>
                  🔄 Refresh Trades
                </button>
              </div>

              {pendingTrades.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '4rem 2rem', background: 'rgba(14, 21, 42, 0.45)', border: '1.5px dashed rgba(255, 255, 255, 0.15)', borderRadius: '20px' }}>
                  <div style={{ fontSize: '2.8rem' }}>🎉</div>
                  <h3 style={{ fontWeight: 800, color: '#F8FAFC', fontSize: '1.25rem', marginTop: '0.5rem' }}>No trades pending review!</h3>
                  <p style={{ color: '#94A3B8', fontSize: '0.875rem' }}>All submitted trades are verified and live on the trading floor.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {pendingTrades.map(trade => (
                    <div key={trade.tradeId} className="pending-trade-card" style={{ background: '#0F172A', border: '1px solid #1E293B', borderRadius: '16px', padding: '1.25rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #1E293B', paddingBottom: '0.75rem' }}>
                        <div>
                          <strong style={{ color: '#F8FAFC', fontSize: '1.05rem' }}>{trade.creatorName || 'Trader'}</strong>
                          <span className={`role-pill ${(trade.creatorRole || 'user').toLowerCase()}`} style={{ marginLeft: '0.5rem' }}>
                            {(trade.creatorRole || 'USER').toUpperCase()}
                          </span>
                          <div style={{ color: '#94A3B8', fontSize: '0.8rem', marginTop: '2px' }}>{trade.creatorEmail} &bull; ID: <code>{trade.tradeId}</code></div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button type="button" onClick={() => handleApproveTrade(trade.tradeId)} className="btn-approve-item" style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem', borderRadius: '8px' }}>
                            ✓ Approve
                          </button>
                          <button type="button" onClick={() => handleRejectTrade(trade.tradeId)} className="btn-reject-item" style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem', borderRadius: '8px' }}>
                            ✕ Reject
                          </button>
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div style={{ background: '#0B0F19', padding: '0.85rem', borderRadius: '10px' }}>
                          <div style={{ color: '#10B981', fontWeight: 800, fontSize: '0.85rem', marginBottom: '0.5rem' }}>YOU GIVE</div>
                          {(trade.giveItems || []).map((gi, idx) => (
                            <div key={idx} style={{ color: '#E2E8F0', fontSize: '0.85rem' }}>• {gi.name} (💎 {Number(gi.value).toLocaleString()})</div>
                          ))}
                        </div>
                        <div style={{ background: '#0B0F19', padding: '0.85rem', borderRadius: '10px' }}>
                          <div style={{ color: '#60A5FA', fontWeight: 800, fontSize: '0.85rem', marginBottom: '0.5rem' }}>THEY WANT</div>
                          {(trade.wantItems || []).map((wi, idx) => (
                            <div key={idx} style={{ color: '#E2E8F0', fontSize: '0.85rem' }}>• {wi.name} (💎 {Number(wi.value).toLocaleString()})</div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ========================================== */}
          {/* TAB 3: ITEM MANAGER */}
          {/* ========================================== */}
          {activeTab === 'item-manager' && (
            <section>
              <div className="dash-section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h1 className="dash-title" style={{ fontSize: '1.75rem', fontWeight: 900, color: '#F8FAFC', margin: 0 }}>Item Manager</h1>
                  <p className="dash-subtitle" style={{ fontSize: '0.9rem', color: '#94A3B8', marginTop: '0.35rem' }}>Manage live anime loot, pets, weapons and trading values.</p>
                </div>
                <button type="button" onClick={() => setIsAddModalOpen(true)} className="btn-action-3d" style={{ padding: '0.55rem 1.15rem' }}>
                  ➕ Add New Item
                </button>
              </div>

              <div className="items-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1.25rem' }}>
                {items.map(item => (
                  <div key={item._id} className="item-card-3d" style={{ background: '#0F172A', borderRadius: '16px', overflow: 'hidden', border: '1px solid #1E293B' }}>
                    <div className="item-image-wrap" style={{ height: '180px', background: '#090D1A', position: 'relative' }}>
                      <span className="item-rarity-badge" style={{ position: 'absolute', top: '10px', left: '10px', zIndex: 2 }}>{item.rarity}</span>
                      <img className="item-image" src={getCleanImg(item.image)} alt={item.name} onError={(e) => { e.target.src = '/logo.png'; }} style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '0.75rem' }} />
                    </div>
                    <div className="item-card-body" style={{ padding: '1rem' }}>
                      <span className="item-category-tag" style={{ color: '#60A5FA', fontSize: '0.75rem', fontWeight: 800 }}>{item.category} &bull; Demand: {item.demand}</span>
                      <h3 className="item-name" style={{ fontSize: '1.1rem', fontWeight: 800, color: '#FFF', margin: '0.35rem 0' }}>{item.name}</h3>
                      <div className="item-value-box" style={{ background: '#0B0F19', padding: '0.5rem 0.75rem', borderRadius: '8px', marginBottom: '0.75rem' }}>
                        <span className="item-value-label" style={{ fontSize: '0.65rem', color: '#94A3B8' }}>Current Value</span>
                        <span className="item-value-num" style={{ fontSize: '1.1rem', fontWeight: 900, color: '#00F0FF' }}>💎 {Number(item.value).toLocaleString()}</span>
                      </div>
                      <button 
                        type="button" 
                        onClick={() => handleDeleteItem(item._id, item.name)} 
                        className="btn-delete-trade-admin" 
                        style={{ width: '100%', justifyContent: 'center', padding: '0.5rem', background: '#DC2626', color: '#FFF', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 700 }}
                      >
                        🗑️ Delete Item
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ========================================== */}
          {/* TAB 4: USER MANAGEMENT */}
          {/* ========================================== */}
          {activeTab === 'user-management' && (
            <section>
              <div className="dash-section-header" style={{ marginBottom: '1.75rem' }}>
                <h1 className="dash-title" style={{ fontSize: '1.75rem', fontWeight: 900, color: '#F8FAFC', margin: 0 }}>User Management</h1>
                <p className="dash-subtitle" style={{ fontSize: '0.9rem', color: '#94A3B8', marginTop: '0.35rem' }}>Manage registered accounts, role permissions, and access status</p>
              </div>

              {!isAdmin && (
                <div className="moderator-restricted-notice" style={{ display: 'flex', marginBottom: '1.25rem', padding: '0.75rem 1rem', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '10px', color: '#FBBF24', fontSize: '0.85rem' }}>
                  <span>⚠️ <strong>Moderator Mode:</strong> User deletion is strictly reserved for Admin accounts.</span>
                </div>
              )}

              <div className="table-container-3d" style={{ background: '#0F172A', borderRadius: '16px', overflow: 'hidden', border: '1px solid #1E293B' }}>
                <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: '#0B0F19', borderBottom: '1px solid #1E293B' }}>
                      <th style={{ padding: '0.85rem 1rem', color: '#94A3B8', fontSize: '0.8rem' }}>User</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#94A3B8', fontSize: '0.8rem' }}>Email</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#94A3B8', fontSize: '0.8rem' }}>Role</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#94A3B8', fontSize: '0.8rem' }}>Status</th>
                      <th style={{ padding: '0.85rem 1rem', color: '#94A3B8', fontSize: '0.8rem' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u._id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                        <td style={{ padding: '0.85rem 1rem', color: '#FFF' }}><strong>{u.name || u.fullName}</strong></td>
                        <td style={{ padding: '0.85rem 1rem', color: '#94A3B8' }}>{u.email}</td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          {isAdmin ? (
                            <select 
                              className="form-input" 
                              style={{ width: '120px', padding: '0.35rem 0.6rem', background: '#0B0F19', border: '1px solid #334155', color: '#FFF', borderRadius: '6px' }} 
                              value={u.role} 
                              onChange={e => handleChangeRole(u, e.target.value)}
                            >
                              <option value="user">USER</option>
                              <option value="moderator">MODERATOR</option>
                              <option value="admin">ADMIN</option>
                            </select>
                          ) : (
                            <span className={`role-pill ${u.role}`}>{u.role.toUpperCase()}</span>
                          )}
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <span style={{ color: u.isActive ? '#10B981' : '#EF4444', fontWeight: 800 }}>
                            {u.isActive ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button 
                              type="button" 
                              onClick={() => handleToggleUserStatus(u)} 
                              className="btn-secondary" 
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                            >
                              {u.isActive ? 'Block' : 'Unblock'}
                            </button>
                            {isAdmin && (
                              <button 
                                type="button" 
                                onClick={() => handleDeleteUser(u)} 
                                style={{ padding: '0.35rem 0.65rem', background: '#DC2626', color: '#FFF', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '0.75rem' }}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      </div>

      <AddItemModal 
        isOpen={isAddModalOpen} 
        onClose={() => setIsAddModalOpen(false)} 
        onItemAdded={loadAll} 
      />
    </div>
  );
}
