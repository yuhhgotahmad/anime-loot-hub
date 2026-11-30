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
  const [activeTab, setActiveTab] = useState('item-manager');
  const [items, setItems] = useState([]);
  const [pendingItems, setPendingItems] = useState([]);
  const [pendingTrades, setPendingTrades] = useState([]);
  const [users, setUsers] = useState([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [alert, setAlert] = useState(null);

  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = getCurrentUser();

  useEffect(() => {
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'moderator')) {
      alert('Access Denied: Staff permissions required.');
      navigate('/login');
      return;
    }

    if (location.pathname.includes('review-trades')) setActiveTab('review-trades');
    else if (location.pathname.includes('review-items')) setActiveTab('review-items');
    else if (location.pathname.includes('user-management')) setActiveTab('user-management');
    else setActiveTab('item-manager');

    loadAll();
  }, [location.pathname]);

  const loadAll = async () => {
    try {
      const [iData, piData, ptData, uData] = await Promise.all([
        fetchItems('approved'),
        fetchPendingItems(),
        fetchPendingTrades(),
        fetchAllUsers()
      ]);
      setItems(iData.items || []);
      setPendingItems(piData.items || []);
      setPendingTrades(ptData.trades || []);
      setUsers(uData.users || []);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    }
  };

  const isAdmin = currentUser?.role === 'admin';

  // Handlers for Items
  const handleApproveItem = async (id, name) => {
    if (!window.confirm(`Approve "${name}" and publish to live store?`)) return;
    try {
      await approveItem(id, { requesterRole: currentUser.role, requesterEmail: currentUser.email });
      setAlert({ type: 'success', message: `Item "${name}" approved and published!` });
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

  return (
    <div>
      <Navbar />

      <div className="dash-container">
        {/* Sidebar */}
        <aside className="dash-sidebar">
          <button 
            type="button" 
            className={`sidebar-link ${activeTab === 'item-manager' ? 'active' : ''}`}
            onClick={() => setActiveTab('item-manager')}
          >
            <span>💎 Item Manager</span>
          </button>

          <button 
            type="button" 
            className={`sidebar-link ${activeTab === 'user-management' ? 'active' : ''}`}
            onClick={() => setActiveTab('user-management')}
          >
            <span>👥 User Management</span>
          </button>

          <button 
            type="button" 
            className={`sidebar-link ${activeTab === 'review-items' ? 'active' : ''}`}
            onClick={() => setActiveTab('review-items')}
          >
            <span>📋 Review Items</span>
            {pendingItems.length > 0 && (
              <span className="badge-pending-count">{pendingItems.length}</span>
            )}
          </button>

          <button 
            type="button" 
            className={`sidebar-link ${activeTab === 'review-trades' ? 'active' : ''}`}
            onClick={() => setActiveTab('review-trades')}
          >
            <span>🔄 Review Trades</span>
            {pendingTrades.length > 0 && (
              <span className="badge-pending-count" style={{ background: '#6366F1', color: '#fff' }}>
                {pendingTrades.length}
              </span>
            )}
          </button>
        </aside>

        {/* Main Content Area */}
        <main className="dash-main">
          {alert && (
            <div className={`alert-box active ${alert.type === 'success' ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: '1.5rem' }}>
              <span className="alert-content">{alert.message}</span>
            </div>
          )}

          {/* TAB 1: ITEM MANAGER */}
          {activeTab === 'item-manager' && (
            <section>
              <div className="dash-section-header">
                <div>
                  <h1 className="dash-title">Item Manager</h1>
                  <p className="dash-subtitle">Manage Anime &amp; Roblox Loot, Pets, Weapons and their trading values</p>
                </div>
                <button type="button" onClick={() => setIsAddModalOpen(true)} className="btn-action-3d">
                  ➕ Add New Item
                </button>
              </div>

              <div className="items-grid">
                {items.map(item => (
                  <div key={item._id} className="item-card-3d">
                    <div className="item-image-wrap">
                      <span className="item-rarity-badge">{item.rarity}</span>
                      <img className="item-image" src={item.image} alt={item.name} onError={(e) => { e.target.src = '/logo.png'; }} />
                    </div>
                    <div className="item-card-body">
                      <span className="item-category-tag">{item.category} &bull; Demand: {item.demand}</span>
                      <h3 className="item-name">{item.name}</h3>
                      <div className="item-value-box">
                        <span className="item-value-label">Current Value</span>
                        <span className="item-value-num">💎 {Number(item.value).toLocaleString()}</span>
                      </div>
                      <div style={{ marginTop: '0.85rem' }}>
                        <button 
                          type="button" 
                          onClick={() => handleDeleteItem(item._id, item.name)} 
                          className="btn-delete-trade-admin" 
                          style={{ width: '100%', justifyContent: 'center' }}
                        >
                          🗑️ Delete Item
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 2: USER MANAGEMENT */}
          {activeTab === 'user-management' && (
            <section>
              <div className="dash-section-header">
                <div>
                  <h1 className="dash-title">User Management</h1>
                  <p className="dash-subtitle">Manage registered accounts, role permissions, and access status</p>
                </div>
              </div>

              {!isAdmin && (
                <div className="moderator-restricted-notice" style={{ display: 'flex', marginBottom: '1.25rem' }}>
                  <span>⚠️ <strong>Moderator Mode:</strong> User deletion is strictly reserved for Admin accounts.</span>
                </div>
              )}

              <div className="table-container-3d">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u._id}>
                        <td><strong>{u.fullName}</strong></td>
                        <td>{u.email}</td>
                        <td>
                          {isAdmin ? (
                            <select 
                              className="form-input" 
                              style={{ width: '120px', padding: '0.35rem 0.6rem' }} 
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
                        <td>
                          <span style={{ color: u.isActive ? '#10B981' : '#EF4444', fontWeight: 800 }}>
                            {u.isActive ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button 
                              type="button" 
                              onClick={() => handleToggleUserStatus(u)} 
                              className="btn-secondary" 
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                            >
                              {u.isActive ? 'Block' : 'Unblock'}
                            </button>
                            {isAdmin ? (
                              <button 
                                type="button" 
                                onClick={() => handleDeleteUser(u)} 
                                className="btn-delete-trade-admin" 
                                style={{ padding: '0.35rem 0.65rem' }}
                              >
                                Delete
                              </button>
                            ) : (
                              <span className="mod-locked-pill">🔒 Locked</span>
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

          {/* TAB 3: REVIEW ITEMS */}
          {activeTab === 'review-items' && (
            <section>
              <div className="dash-section-header">
                <div>
                  <h1 className="dash-title">Review Items Queue</h1>
                  <p className="dash-subtitle">User-submitted loot items waiting for Admin or Moderator approval</p>
                </div>
              </div>

              <div className="items-grid">
                {pendingItems.length === 0 ? (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '3.5rem', background: '#FFFFFF', border: '1.5px dashed #CBD5E1', borderRadius: '16px' }}>
                    <div style={{ fontSize: '2.5rem' }}>🎉</div>
                    <p style={{ fontWeight: 800, color: '#0F172A', fontSize: '1.1rem', marginTop: '0.5rem' }}>No items pending review!</p>
                  </div>
                ) : (
                  pendingItems.map(item => (
                    <div key={item._id} className="item-card-3d" style={{ border: '1.5px solid #F59E0B' }}>
                      <div className="item-image-wrap">
                        <span className="item-rarity-badge" style={{ background: '#F59E0B' }}>PENDING</span>
                        <img className="item-image" src={item.image} alt={item.name} onError={(e) => { e.target.src = '/logo.png'; }} />
                      </div>
                      <div className="item-card-body">
                        <span className="item-category-tag">{item.category}</span>
                        <h3 className="item-name">{item.name}</h3>
                        <div className="item-value-box">
                          <span className="item-value-label">Proposed Value</span>
                          <span className="item-value-num">💎 {Number(item.value).toLocaleString()}</span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748B', margin: '0.65rem 0' }}>
                          Submitted by: <strong>{item.submittedByEmail}</strong>
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button type="button" onClick={() => handleApproveItem(item._id, item.name)} className="btn-approve-item">
                            Approve
                          </button>
                          <button type="button" onClick={() => handleRejectItem(item._id, item.name)} className="btn-reject-item">
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {/* TAB 4: REVIEW TRADES */}
          {activeTab === 'review-trades' && (
            <section>
              <div className="dash-section-header">
                <div>
                  <h1 className="dash-title">Review Community Trades</h1>
                  <p className="dash-subtitle">User-submitted trade offers waiting for Admin or Moderator approval before going live</p>
                </div>
                <button type="button" onClick={loadAll} className="btn-action-3d" style={{ fontSize: '0.85rem' }}>
                  🔄 Refresh Trades
                </button>
              </div>

              <div className="pending-trades-container">
                {pendingTrades.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3.5rem', background: 'rgba(14, 21, 42, 0.45)', border: '1.5px dashed rgba(255, 255, 255, 0.15)', borderRadius: '16px' }}>
                    <div style={{ fontSize: '2.5rem' }}>🎉</div>
                    <p style={{ fontWeight: 800, color: '#F8FAFC', fontSize: '1.1rem', marginTop: '0.5rem' }}>No trades pending review!</p>
                  </div>
                ) : (
                  pendingTrades.map(trade => (
                    <div key={trade.tradeId} className="pending-trade-card">
                      <div className="pending-trade-header">
                        <div className="pending-trade-user">
                          <div>
                            <span className="pending-trade-user-name">{trade.creatorName}</span>
                            <span className={`role-pill ${trade.creatorRole}`} style={{ marginLeft: '0.5rem' }}>
                              {trade.creatorRole.toUpperCase()}
                            </span>
                            <div className="pending-trade-user-meta">
                              <span>{trade.creatorEmail}</span> &bull; <span>ID: <code>{trade.tradeId}</code></span>
                            </div>
                          </div>
                        </div>
                        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#F59E0B', background: 'rgba(245, 158, 11, 0.15)', padding: '0.2rem 0.6rem', borderRadius: '4px' }}>
                          PENDING APPROVAL
                        </span>
                      </div>

                      <div className="pending-trade-body">
                        {/* Give */}
                        <div className="pending-trade-side give">
                          <div className="pending-side-title">
                            <span>OFFERING (GIVE)</span>
                            <span className="pending-side-total">💎 {(trade.giveTotalValue || 0).toLocaleString()}</span>
                          </div>
                          <div className="pending-items-list">
                            {trade.giveItems?.map((i, idx) => (
                              <div key={idx} className="pending-item-chip">
                                <img src={i.image} alt={i.name} onError={(e) => { e.target.src = '/logo.png'; }} />
                                <div className="pending-item-info">
                                  <span className="pending-item-name">{i.name}</span>
                                  <span className="pending-item-val">💎 {Number(i.value).toLocaleString()}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="pending-exchange-icon">⇄</div>

                        {/* Want */}
                        <div className="pending-trade-side want">
                          <div className="pending-side-title">
                            <span>WANTING (RECEIVE)</span>
                            <span className="pending-side-total">💎 {(trade.wantTotalValue || 0).toLocaleString()}</span>
                          </div>
                          <div className="pending-items-list">
                            {trade.wantItems?.map((i, idx) => (
                              <div key={idx} className="pending-item-chip">
                                <img src={i.image} alt={i.name} onError={(e) => { e.target.src = '/logo.png'; }} />
                                <div className="pending-item-info">
                                  <span className="pending-item-name">{i.name}</span>
                                  <span className="pending-item-val">💎 {Number(i.value).toLocaleString()}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {trade.note && (
                        <div className="pending-trade-note" style={{ margin: '0.75rem 0' }}>
                          💬 "{trade.note}"
                        </div>
                      )}

                      <div className="pending-trade-actions">
                        <button type="button" onClick={() => handleApproveTrade(trade.tradeId)} className="btn-approve-item">
                          Accept &amp; Publish
                        </button>
                        <button type="button" onClick={() => handleRejectTrade(trade.tradeId)} className="btn-reject-item">
                          Reject
                        </button>
                        {isAdmin ? (
                          <button type="button" onClick={() => handleDeleteTrade(trade.tradeId)} className="btn-delete-trade-admin">
                            Delete Trade
                          </button>
                        ) : (
                          <span className="mod-locked-pill" title="Moderators cannot delete trades from the database. Only Admins can delete.">
                            🔒 Delete Locked (Admin Only)
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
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
