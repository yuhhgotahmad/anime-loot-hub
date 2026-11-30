import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import { fetchTrades, fetchItems, createTrade, deleteTrade, getCurrentUser } from '../services/api';
import socket from '../services/socket';

export default function TradeFloor() {
  const [trades, setTrades] = useState([]);
  const [catalogItems, setCatalogItems] = useState([]);
  const [giveItems, setGiveItems] = useState([]);
  const [wantItems, setWantItems] = useState([]);
  const [note, setNote] = useState('');
  const [filterType, setFilterType] = useState('ALL');

  // Item Picker Modal State
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerSide, setPickerSide] = useState('give'); // 'give' or 'want'
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCat, setPickerCat] = useState('all');

  const [alert, setAlert] = useState(null);
  const [isPublishing, setIsPublishing] = useState(false);

  const currentUser = getCurrentUser();

  const loadData = async () => {
    try {
      const [tData, iData] = await Promise.all([
        fetchTrades(),
        fetchItems('approved')
      ]);
      setTrades(tData.trades || []);
      setCatalogItems(iData.items || []);
    } catch (err) {
      console.error('Failed to load trading floor data:', err);
    }
  };

  useEffect(() => {
    loadData();
    socket.connect();

    const unsubscribe = socket.subscribe((msg) => {
      if (msg.type === 'NEW_TRADE' && msg.trade) {
        setTrades(prev => [msg.trade, ...prev.filter(t => t.tradeId !== msg.trade.tradeId)]);
      } else if (msg.type === 'DELETE_TRADE' && msg.tradeId) {
        setTrades(prev => prev.filter(t => t.tradeId !== msg.tradeId));
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Calculate totals & win/loss
  const giveTotal = giveItems.reduce((acc, curr) => acc + (Number(curr.value) || 0), 0);
  const wantTotal = wantItems.reduce((acc, curr) => acc + (Number(curr.value) || 0), 0);
  const diff = wantTotal - giveTotal;
  const diffPercent = giveTotal > 0 ? Math.round((diff / giveTotal) * 100) : 0;

  let statusBadge = 'FAIR TRADE';
  let badgeClass = 'status-fair';
  let summaryText = 'Fair trade! Both sides have equivalent value.';

  if (giveItems.length > 0 && wantItems.length > 0) {
    if (diff > (giveTotal * 0.1)) {
      statusBadge = 'WIN / PROFIT';
      badgeClass = 'status-win';
      summaryText = `You are gaining +${diff.toLocaleString()} value (+${diffPercent}% profit) in this exchange!`;
    } else if (diff < -(giveTotal * 0.1)) {
      statusBadge = 'LOSS / OVERPAY';
      badgeClass = 'status-loss';
      summaryText = `You are offering ${Math.abs(diff).toLocaleString()} more value than you are receiving.`;
    }
  }

  const openPicker = (side) => {
    setPickerSide(side);
    setPickerSearch('');
    setPickerCat('all');
    setIsPickerOpen(true);
  };

  const handleSelectItem = (item) => {
    const list = pickerSide === 'give' ? giveItems : wantItems;
    const exists = list.some(i => i._id === item._id);

    if (exists) {
      if (pickerSide === 'give') setGiveItems(giveItems.filter(i => i._id !== item._id));
      else setWantItems(wantItems.filter(i => i._id !== item._id));
    } else {
      if (list.length >= 4) {
        alert('You can select a maximum of 4 items per side.');
        return;
      }
      if (pickerSide === 'give') setGiveItems([...giveItems, item]);
      else setWantItems([...wantItems, item]);
    }
  };

  const handlePublish = async () => {
    if (!currentUser) {
      setAlert({ type: 'error', message: 'Please sign in or create an account to publish trades to the floor!' });
      return;
    }
    if (giveItems.length === 0 || wantItems.length === 0) {
      setAlert({ type: 'error', message: 'Please add at least 1 item to both YOU GIVE and YOU WANT.' });
      return;
    }

    setIsPublishing(true);
    setAlert(null);
    try {
      const res = await createTrade({
        userEmail: currentUser.email,
        giveItemIds: giveItems.map(i => i._id),
        wantItemIds: wantItems.map(i => i._id),
        note
      });

      if (res.isPending) {
        setAlert({ type: 'success', message: 'Trade offer submitted for review! An Admin or Moderator will review and approve it before it appears on the Live Floor. ⏳' });
      } else {
        setAlert({ type: 'success', message: 'Trade published successfully to Live Community Floor! 🎉' });
      }

      setGiveItems([]);
      setWantItems([]);
      setNote('');
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleDeleteTrade = async (tradeId) => {
    if (!window.confirm('Are you sure you want to cancel/delete this trade?')) return;
    try {
      await deleteTrade(tradeId, { requesterEmail: currentUser?.email, requesterRole: currentUser?.role });
      setTrades(prev => prev.filter(t => t.tradeId !== tradeId));
    } catch (err) {
      alert(err.message || 'Failed to delete trade');
    }
  };

  const filteredTrades = trades.filter(t => {
    if (filterType === 'ALL') return true;
    return t.calculation?.status === filterType;
  });

  return (
    <div>
      <Navbar />

      <div style={{ maxWidth: '1180px', margin: '0 auto', padding: '2rem 1.5rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div className="hero-badge" style={{ display: 'inline-flex', marginBottom: '0.75rem' }}>
            ⚡ Live Blox &amp; Anime Trading Floor
          </div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 900, color: '#F8FAFC', letterSpacing: '-0.02em' }}>
            Real-Time Community Trading Floor
          </h1>
          <p style={{ color: '#94A3B8', marginTop: '0.5rem', fontSize: '1.05rem' }}>
            Exchange rare weapons, pets &amp; relics. Compute fair margins and post live offers instantly!
          </p>
        </div>

        {/* 3D Trade Value Calculator */}
        <div className="trade-calculator-card">
          <div className="calc-header">
            <div>
              <span className="calc-live-pill">⚡ LIVE VALUE CALCULATOR</span>
              <h2 className="calc-title">Trade Value Calculator &amp; Creator</h2>
              <p className="calc-desc">Select items to give and receive. Values and win/loss calculate automatically.</p>
            </div>
            <button 
              type="button" 
              onClick={() => { setGiveItems([]); setWantItems([]); setNote(''); }}
              className="btn-reset-slots"
            >
              Reset Slots
            </button>
          </div>

          {alert && (
            <div className={`calc-alert-box ${alert.type === 'success' ? 'success' : 'error'}`} style={{ display: 'block', margin: '1rem 0' }}>
              <span>{alert.message}</span>
            </div>
          )}

          <div className="calc-matrix">
            {/* You Give Side */}
            <div className="calc-column give">
              <div className="calc-col-header">
                <span className="calc-col-title">YOU GIVE (YOUR OFFER)</span>
                <span className="calc-col-total">💎 {giveTotal.toLocaleString()}</span>
              </div>

              <div className="trade-slots-grid">
                {[0, 1, 2, 3].map(idx => {
                  const item = giveItems[idx];
                  return item ? (
                    <div key={item._id} className="trade-slot filled">
                      <button 
                        type="button" 
                        className="slot-remove-btn" 
                        onClick={() => setGiveItems(giveItems.filter(i => i._id !== item._id))}
                      >
                        ✕
                      </button>
                      <img src={item.image} alt={item.name} className="slot-img" onError={(e) => { e.target.src = '/logo.png'; }} />
                      <div className="slot-name">{item.name}</div>
                      <div className="slot-val">💎 {Number(item.value).toLocaleString()}</div>
                    </div>
                  ) : (
                    <div key={idx} className="trade-slot empty" onClick={() => openPicker('give')}>
                      <span className="slot-plus">＋</span>
                      <span>Add Item</span>
                    </div>
                  );
                })}
              </div>

              <button type="button" className="btn-add-slot-item" onClick={() => openPicker('give')}>
                ➕ Add Item to Give (Max 4)
              </button>
            </div>

            {/* Center Calculation Widget */}
            <div className="calc-column-center">
              <div className="calc-swap-icon">⇄</div>

              <div className={`calc-indicator-box ${badgeClass}`}>
                <div className="calc-badge-title">{statusBadge}</div>
                <div className="calc-diff-num">
                  {diff >= 0 ? `+${diff.toLocaleString()}` : diff.toLocaleString()}
                </div>
                <div className="calc-diff-percent">
                  {diffPercent >= 0 ? `+${diffPercent}%` : `${diffPercent}%`}
                </div>
                <div className="calc-diff-summary">{summaryText}</div>
              </div>
            </div>

            {/* You Want Side */}
            <div className="calc-column want">
              <div className="calc-col-header">
                <span className="calc-col-title">YOU WANT (REQUESTED LOOT)</span>
                <span className="calc-col-total">💎 {wantTotal.toLocaleString()}</span>
              </div>

              <div className="trade-slots-grid">
                {[0, 1, 2, 3].map(idx => {
                  const item = wantItems[idx];
                  return item ? (
                    <div key={item._id} className="trade-slot filled">
                      <button 
                        type="button" 
                        className="slot-remove-btn" 
                        onClick={() => setWantItems(wantItems.filter(i => i._id !== item._id))}
                      >
                        ✕
                      </button>
                      <img src={item.image} alt={item.name} className="slot-img" onError={(e) => { e.target.src = '/logo.png'; }} />
                      <div className="slot-name">{item.name}</div>
                      <div className="slot-val">💎 {Number(item.value).toLocaleString()}</div>
                    </div>
                  ) : (
                    <div key={idx} className="trade-slot empty" onClick={() => openPicker('want')}>
                      <span className="slot-plus">＋</span>
                      <span>Add Item</span>
                    </div>
                  );
                })}
              </div>

              <button type="button" className="btn-add-slot-item" onClick={() => openPicker('want')}>
                ➕ Add Item to Want (Max 4)
              </button>
            </div>
          </div>

          <div style={{ marginTop: '1.25rem' }}>
            <input 
              type="text" 
              className="form-input" 
              placeholder="Add optional note: e.g. Fast trade, add me on Roblox!"
              value={note}
              onChange={e => setNote(e.target.value)}
              maxLength={150}
            />
          </div>

          <button 
            type="button" 
            onClick={handlePublish}
            disabled={isPublishing}
            className="btn-action-3d" 
            style={{ width: '100%', marginTop: '1.25rem', padding: '0.9rem', fontSize: '1.05rem', justifyContent: 'center' }}
          >
            {isPublishing ? 'Publishing Trade Offer...' : '🚀 Post Trade to Live Community Floor'}
          </button>
        </div>

        {/* Live Community Feed */}
        <div style={{ marginTop: '3.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h2 style={{ fontSize: '1.6rem', fontWeight: 900, color: '#F8FAFC' }}>Live Community Offers</h2>
              <p style={{ color: '#94A3B8', fontSize: '0.9rem' }}>Real-time verified trade proposals from players</p>
            </div>

            <div className="feed-filter-tabs">
              {['ALL', 'WIN', 'FAIR', 'LOSS'].map(type => (
                <button 
                  key={type}
                  type="button" 
                  className={`feed-tab-btn ${filterType === type ? 'active' : ''}`}
                  onClick={() => setFilterType(type)}
                >
                  {type === 'ALL' ? 'All Offers' : (type === 'WIN' ? '🟢 Win / Profit' : (type === 'FAIR' ? '🔵 Fair Deals' : '🔴 Overpay'))}
                </button>
              ))}
            </div>
          </div>

          <div className="trades-feed-grid">
            {filteredTrades.length === 0 ? (
              <p style={{ color: '#94A3B8', textAlign: 'center', gridColumn: '1 / -1', padding: '3rem' }}>
                No active trade offers matching this filter.
              </p>
            ) : (
              filteredTrades.map(trade => {
                const isOwner = currentUser && currentUser.email?.toLowerCase() === trade.creatorEmail?.toLowerCase();
                const isStaff = currentUser && (currentUser.role === 'admin' || currentUser.role === 'moderator');
                const calc = trade.calculation || { status: 'FAIR', diffValue: 0, diffPercent: 0 };
                const stClass = calc.status === 'WIN' ? 'status-win' : (calc.status === 'LOSS' ? 'status-loss' : 'status-fair');

                return (
                  <article key={trade.tradeId} className={`feed-trade-card ${stClass}`}>
                    <header className="feed-card-header">
                      <div className="trader-meta">
                        <span className="trader-avatar">
                          {(trade.creatorName || 'T').charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <div className="trader-name-row">
                            <span className="trader-name">{trade.creatorName}</span>
                            {trade.creatorRole !== 'user' && (
                              <span className={`badge-role ${trade.creatorRole}`}>{trade.creatorRole.toUpperCase()}</span>
                            )}
                          </div>
                          <span className="trade-time">{new Date(trade.createdAt).toLocaleTimeString()}</span>
                        </div>
                      </div>

                      <div className={`feed-card-badge ${stClass}`}>
                        {calc.status === 'WIN' ? '🟢 WIN' : (calc.status === 'LOSS' ? '🔴 OVERPAY' : '🔵 FAIR')}
                      </div>
                    </header>

                    <div className="feed-card-body">
                      {/* Give */}
                      <div className="feed-column give">
                        <div className="feed-col-header">
                          <span>OFFERING</span>
                          <span className="feed-col-val">💎 {(trade.giveTotalValue || 0).toLocaleString()}</span>
                        </div>
                        <div className="feed-items-row">
                          {trade.giveItems?.map((item, idx) => (
                            <div key={idx} className="feed-mini-item" title={item.name}>
                              <img src={item.image} alt={item.name} onError={(e) => { e.target.src = '/logo.png'; }} />
                              <span className="mini-val">💎 {Number(item.value).toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="feed-exchange-divider">⇄</div>

                      {/* Want */}
                      <div className="feed-column want">
                        <div className="feed-col-header">
                          <span>WANTING</span>
                          <span className="feed-col-val">💎 {(trade.wantTotalValue || 0).toLocaleString()}</span>
                        </div>
                        <div className="feed-items-row">
                          {trade.wantItems?.map((item, idx) => (
                            <div key={idx} className="feed-mini-item" title={item.name}>
                              <img src={item.image} alt={item.name} onError={(e) => { e.target.src = '/logo.png'; }} />
                              <span className="mini-val">💎 {Number(item.value).toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {trade.note && (
                      <div className="feed-trade-note">
                        <span>💬 "{trade.note}"</span>
                      </div>
                    )}

                    <footer className="feed-card-footer">
                      <div className="feed-calc-diff">
                        <span>Diff: <strong>{calc.diffValue >= 0 ? `+${calc.diffValue.toLocaleString()}` : calc.diffValue.toLocaleString()}</strong> ({calc.diffPercent}%)</span>
                      </div>

                      {(isOwner || isStaff) && (
                        <button 
                          type="button" 
                          onClick={() => handleDeleteTrade(trade.tradeId)}
                          className="btn-trade-delete" 
                          title="Delete trade"
                        >
                          ✕ Delete
                        </button>
                      )}
                    </footer>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Item Picker Modal */}
      {isPickerOpen && (
        <div className="modal-overlay active" style={{ display: 'flex' }} onClick={() => setIsPickerOpen(false)}>
          <div className="modal-card" style={{ maxWidth: '640px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                Select Items for {pickerSide === 'give' ? 'YOU GIVE' : 'YOU WANT'}
              </h2>
              <p className="modal-desc">Pick items from the live catalog to add to your trade offer.</p>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Search catalog items..."
                value={pickerSearch}
                onChange={e => setPickerSearch(e.target.value)}
              />
              <select className="form-input" style={{ width: '140px' }} value={pickerCat} onChange={e => setPickerCat(e.target.value)}>
                <option value="all">All Cats</option>
                <option value="pet">Pets</option>
                <option value="weapon">Weapons</option>
                <option value="relic">Relics</option>
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '0.75rem', maxHeight: '340px', overflowY: 'auto' }}>
              {catalogItems
                .filter(i => {
                  const matchName = i.name.toLowerCase().includes(pickerSearch.toLowerCase());
                  const matchCat = pickerCat === 'all' || (i.category || '').toLowerCase() === pickerCat;
                  return matchName && matchCat;
                })
                .map(item => {
                  const isSelected = (pickerSide === 'give' ? giveItems : wantItems).some(i => i._id === item._id);
                  return (
                    <div 
                      key={item._id}
                      onClick={() => handleSelectItem(item)}
                      style={{
                        background: isSelected ? 'rgba(0, 240, 255, 0.15)' : 'rgba(255, 255, 255, 0.04)',
                        border: isSelected ? '2px solid #00F0FF' : '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '12px',
                        padding: '0.65rem',
                        cursor: 'pointer',
                        textAlign: 'center',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <img src={item.image} alt={item.name} style={{ width: '56px', height: '56px', objectFit: 'cover', borderRadius: '8px', margin: '0 auto 0.4rem' }} onError={(e) => { e.target.src = '/logo.png'; }} />
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#F8FAFC', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</div>
                      <div style={{ fontSize: '0.7rem', color: '#38BDF8', fontWeight: 800 }}>💎 {Number(item.value).toLocaleString()}</div>
                    </div>
                  );
                })}
            </div>

            <div style={{ marginTop: '1rem', textAlign: 'right' }}>
              <button type="button" className="btn-action-3d" onClick={() => setIsPickerOpen(false)}>
                Done Selecting
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
