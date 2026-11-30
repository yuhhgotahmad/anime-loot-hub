/**
 * Anime Loot Hub - Live Trading Floor & Blox Fruits Style Calculator
 * Real-time WebSockets + MongoDB integration for Community Trades
 */

// ==========================================
// State Management
// ==========================================
const TradeState = {
  currentUser: null,
  authToken: null,
  catalogItems: [],
  giveItems: [],
  wantItems: [],
  activePickerTarget: 'give', // 'give' or 'want'
  pickerSelectedIds: new Set(),
  trades: [],
  activeFilter: 'all',
  searchQuery: '',
  ws: null,
  reconnectAttempts: 0
};

// ==========================================
// Initialization on DOMContentLoaded
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
  initAuthSession();
  initTradeNavPillInteractions();
  initWebSocket();
  await fetchCatalogItems();
  await fetchTradesFeed();
  renderCalculatorSlots();
  setupEventListeners();
  handleTradeSlugRouting();
  window.addEventListener('popstate', handleTradeSlugRouting);
});

// ==========================================
// Auth Session Manager
// ==========================================
function initAuthSession() {
  try {
    const rawUser = localStorage.getItem('anime_loot_current_user');
    const token = localStorage.getItem('anime_loot_auth_token');
    if (rawUser) {
      TradeState.currentUser = JSON.parse(rawUser);
      TradeState.authToken = token;
      renderNavbarUser();
    }
  } catch (e) {
    console.warn('Could not parse user session:', e);
  }
  updateCalculatorAuthView();
}

function updateCalculatorAuthView() {
  const publishBtn = document.getElementById('btn-publish-trade');
  const guestBanner = document.getElementById('calc-guest-banner');
  if (!publishBtn) return;

  if (TradeState.currentUser) {
    publishBtn.classList.remove('guest');
    publishBtn.innerHTML = `
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"></path></svg>
      <span>Post Trade to Live Community Floor</span>
    `;
    if (guestBanner) guestBanner.style.display = 'none';
  } else {
    publishBtn.classList.add('guest');
    publishBtn.innerHTML = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
      <span>Sign In to Post Trade</span>
    `;
    if (guestBanner) guestBanner.style.display = 'flex';
  }
}

function renderNavbarUser() {
  const authArea = document.getElementById('home-auth-area');
  if (!authArea || !TradeState.currentUser) return;

  const role = (TradeState.currentUser.role || 'user').toLowerCase();
  const name = TradeState.currentUser.name || TradeState.currentUser.fullName || 'Trader';
  const email = TradeState.currentUser.email || '';
  const initial = name.charAt(0).toUpperCase() || 'U';
  const isStaff = role === 'admin' || role === 'moderator';

  const navDashboard = document.getElementById('nav-dashboard');
  if (navDashboard) {
    navDashboard.style.display = isStaff ? 'inline-flex' : 'none';
  }

  authArea.innerHTML = `
    <div style="position: relative;">
      <!-- User Info Badge (Clickable) -->
      <div id="btn-user-profile-badge" 
           role="button" 
           tabindex="0" 
           aria-haspopup="true" 
           aria-expanded="false" 
           title="Click to view profile & trading stats"
           style="display: flex; align-items: center; gap: 0.55rem; cursor: pointer; padding: 0.25rem 0.6rem; border-radius: 999px; transition: all 0.15s ease; background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.1);">
        <span style="width: 30px; height: 30px; border-radius: 50%; background: linear-gradient(135deg, #00d2ff 0%, #3a7bd5 100%); display: inline-flex; align-items: center; justify-content: center; font-weight: 900; font-size: 0.95rem; color: #060810; box-shadow: 0 0 10px rgba(0, 210, 255, 0.45); flex-shrink: 0;">
          ${initial}
        </span>
        <span style="font-weight: 800; font-size: 0.925rem; color: #FFFFFF; letter-spacing: -0.01em;">${name}</span>
        <span class="role-pill ${role} header-role-pill">${role.toUpperCase()}</span>
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#94A3B8" stroke-width="2.5" style="margin-left: 1px; transition: transform 0.2s;"><path d="M6 9l6 6 6-6"></path></svg>
      </div>

      <!-- Profile & Stats Dropdown Card -->
      <div id="user-profile-dropdown-card" 
           style="display: none; position: absolute; top: calc(100% + 10px); right: 0; width: 330px; background: #0B0F19; border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 16px; box-shadow: 0 20px 45px rgba(0, 0, 0, 0.85), 0 0 25px rgba(0, 210, 255, 0.2); backdrop-filter: blur(24px); padding: 1.25rem; z-index: 1000; box-sizing: border-box; text-align: left;">
        
        <!-- User Header Info -->
        <div style="display: flex; align-items: center; gap: 0.85rem; margin-bottom: 0.85rem;">
          <span style="width: 46px; height: 46px; border-radius: 50%; background: linear-gradient(135deg, #00d2ff 0%, #3a7bd5 100%); display: inline-flex; align-items: center; justify-content: center; font-weight: 900; font-size: 1.35rem; color: #060810; box-shadow: 0 0 14px rgba(0, 210, 255, 0.5); flex-shrink: 0;">
            ${initial}
          </span>
          <div style="min-width: 0; flex: 1;">
            <div style="font-weight: 800; font-size: 1.05rem; color: #FFFFFF; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              ${name}
            </div>
            <div style="font-size: 0.785rem; color: #94A3B8; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: flex; align-items: center; gap: 4px;">
              <span>📧</span> <span title="${email}">${email || 'No email'}</span>
            </div>
            <span class="role-pill ${role} header-role-pill" style="margin-top: 4px; display: inline-block;">${role.toUpperCase()}</span>
          </div>
        </div>

        <!-- Divider -->
        <div style="height: 1px; background: rgba(255, 255, 255, 0.08); margin: 0.85rem 0;"></div>

        <!-- Live Trading & Catalog Stats Grid -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.55rem; margin-bottom: 0.85rem;">
          <div style="background: #131927; border: 1px solid #1E293B; border-radius: 10px; padding: 0.6rem 0.75rem;">
            <span style="font-size: 0.7rem; font-weight: 700; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.04em; display: block;">Total Trades</span>
            <span id="trade-user-stat-trades" style="font-size: 1.2rem; font-weight: 900; color: #00F0FF; display: block; margin-top: 2px;">0</span>
          </div>
          <div style="background: #131927; border: 1px solid #1E293B; border-radius: 10px; padding: 0.6rem 0.75rem;">
            <span style="font-size: 0.7rem; font-weight: 700; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.04em; display: block;">Active Floor</span>
            <span id="trade-user-stat-active-trades" style="font-size: 1.2rem; font-weight: 900; color: #10B981; display: block; margin-top: 2px;">0</span>
          </div>
          <div style="background: #131927; border: 1px solid #1E293B; border-radius: 10px; padding: 0.6rem 0.75rem;">
            <span style="font-size: 0.7rem; font-weight: 700; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.04em; display: block;">Items Posted</span>
            <span id="trade-user-stat-items" style="font-size: 1.2rem; font-weight: 900; color: #F59E0B; display: block; margin-top: 2px;">0</span>
          </div>
          <div style="background: #131927; border: 1px solid #1E293B; border-radius: 10px; padding: 0.6rem 0.75rem;">
            <span style="font-size: 0.7rem; font-weight: 700; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.04em; display: block;">Account</span>
            <span style="font-size: 0.85rem; font-weight: 800; color: #60A5FA; display: block; margin-top: 4px;">ACTIVE</span>
          </div>
        </div>

        ${isStaff ? `
          <a href="/dashboard/item-manager" style="display: flex; align-items: center; justify-content: center; gap: 0.4rem; width: 100%; box-sizing: border-box; text-align: center; background: linear-gradient(135deg, rgba(139, 92, 246, 0.25) 0%, rgba(99, 102, 241, 0.2) 100%); border: 1px solid rgba(167, 139, 250, 0.4); border-radius: 8px; padding: 0.55rem; color: #E0E7FF; font-size: 0.825rem; font-weight: 700; text-decoration: none; margin-bottom: 0.5rem; transition: background 0.15s ease;">
            <span>⚙️</span> Management Dashboard &rarr;
          </a>
        ` : ''}
        <button type="button" id="btn-dropdown-logout" class="btn-logout" style="width: 100%; padding: 0.55rem; font-size: 0.825rem; margin-top: 0;">Logout</button>
      </div>
    </div>
    <button type="button" id="btn-logout" class="btn-logout header-btn">Logout</button>
  `;

  const badgeTrigger = document.getElementById('btn-user-profile-badge');
  const dropdownCard = document.getElementById('user-profile-dropdown-card');

  if (badgeTrigger && dropdownCard) {
    badgeTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = dropdownCard.style.display === 'block';
      dropdownCard.style.display = isOpen ? 'none' : 'block';

      if (!isOpen && email) {
        fetch('/api/users/profile?email=' + encodeURIComponent(email))
          .then(r => r.json())
          .then(data => {
            if (data && data.success && data.stats) {
              const tEl = document.getElementById('trade-user-stat-trades');
              const aEl = document.getElementById('trade-user-stat-active-trades');
              const iEl = document.getElementById('trade-user-stat-items');
              if (tEl) tEl.textContent = data.stats.totalTrades ?? 0;
              if (aEl) aEl.textContent = data.stats.activeTrades ?? 0;
              if (iEl) iEl.textContent = data.stats.totalItems ?? 0;
            }
          })
          .catch(() => {});
      }
    });

    document.addEventListener('click', (e) => {
      if (!dropdownCard.contains(e.target) && !badgeTrigger.contains(e.target)) {
        dropdownCard.style.display = 'none';
      }
    });
  }

  const handleLogout = () => {
    localStorage.removeItem('anime_loot_current_user');
    localStorage.removeItem('anime_loot_auth_token');
    window.location.reload();
  };

  document.getElementById('btn-logout')?.addEventListener('click', handleLogout);
  document.getElementById('btn-dropdown-logout')?.addEventListener('click', handleLogout);
}

// ==========================================
// Real-Time WebSocket Connection
// ==========================================
function initWebSocket() {
  const statusPill = document.getElementById('socket-status-pill');
  const statusText = document.getElementById('socket-status-text');

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/`;

  try {
    TradeState.ws = new WebSocket(wsUrl);

    TradeState.ws.onopen = () => {
      console.log('⚡ [WebSocket] Connected to Live Community Trading Floor');
      TradeState.reconnectAttempts = 0;
      if (statusPill && statusText) {
        statusPill.className = 'trade-socket-pill connected';
        statusText.textContent = 'Live Socket Connected (Real-Time Floor)';
      }
    };

    TradeState.ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        handleSocketMessage(payload);
      } catch (err) {
        console.warn('Socket message parse error:', err);
      }
    };

    TradeState.ws.onclose = () => {
      console.warn('🔌 [WebSocket] Connection closed. Reconnecting...');
      if (statusPill && statusText) {
        statusPill.className = 'trade-socket-pill disconnected';
        statusText.textContent = 'Reconnecting to Live Floor...';
      }
      // Reconnect with backoff
      const delay = Math.min(1000 * Math.pow(1.5, TradeState.reconnectAttempts), 8000);
      TradeState.reconnectAttempts++;
      setTimeout(initWebSocket, delay);
    };

    TradeState.ws.onerror = (err) => {
      console.error('WebSocket Error:', err);
    };
  } catch (err) {
    console.error('Could not initialize WebSocket:', err);
  }
}

function handleSocketMessage(payload) {
  if (!payload || !payload.type) return;

  if (payload.type === 'NEW_TRADE' && payload.trade) {
    // Check if trade already exists
    const exists = TradeState.trades.some(t => t.tradeId === payload.trade.tradeId || t._id === payload.trade._id);
    if (!exists) {
      TradeState.trades.unshift(payload.trade);
      renderTradesFeed();
      showFloatingToast(`🔥 New Live Trade posted by ${payload.trade.creatorName}!`);
    }
  } else if (payload.type === 'DELETE_TRADE') {
    const idToDel = payload.tradeId || payload.mongoId;
    TradeState.trades = TradeState.trades.filter(t => t.tradeId !== idToDel && t._id !== idToDel);
    renderTradesFeed();
  }
}

function showFloatingToast(message) {
  const toast = document.createElement('div');
  toast.className = 'trade-live-toast';
  toast.innerHTML = `
    <span class="toast-dot"></span>
    <span>${message}</span>
  `;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('show');
  }, 50);

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

// ==========================================
// Catalog Items (MongoDB /api/items)
// ==========================================
async function fetchCatalogItems() {
  try {
    const res = await fetch('/api/items');
    const data = await res.json();
    if (res.ok && data.success && Array.isArray(data.items)) {
      TradeState.catalogItems = data.items.filter(item => item.status === 'approved' || !item.status);
    }
  } catch (err) {
    console.error('Error fetching catalog items:', err);
  }
}

// ==========================================
// Community Trades Feed (MongoDB /api/trades)
// ==========================================
async function fetchTradesFeed() {
  const grid = document.getElementById('trades-feed-grid');
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const targetTradeId = urlParams.get('trade') || urlParams.get('id') || urlParams.get('tradeId');

    const res = await fetch('/api/trades');
    const data = await res.json();
    if (res.ok && data.success && Array.isArray(data.trades)) {
      TradeState.trades = data.trades;

      // If target trade was requested and not in the list, fetch it specifically
      if (targetTradeId && !TradeState.trades.some(t => 
        (t.tradeId && t.tradeId.toString().toLowerCase() === targetTradeId.toLowerCase()) || 
        (t._id && t._id.toString().toLowerCase() === targetTradeId.toLowerCase())
      )) {
        try {
          const singleRes = await fetch(`/api/trades?id=${encodeURIComponent(targetTradeId)}&status=all`);
          const singleData = await singleRes.json();
          if (singleData.success && singleData.trades && singleData.trades.length > 0) {
            TradeState.trades.unshift(singleData.trades[0]);
          }
        } catch (e) {
          console.warn("Could not fetch target trade fallback:", e);
        }
      }

      renderTradesFeed();
    } else {
      if (grid) grid.innerHTML = `<div class="feed-empty-state"><p>No active trade offers found. Be the first to post!</p></div>`;
    }
  } catch (err) {
    console.error('Error fetching trades:', err);
    if (grid) grid.innerHTML = `<div class="feed-empty-state"><p>Failed to connect to trading database.</p></div>`;
  }
}

function renderTradesFeed() {
  const grid = document.getElementById('trades-feed-grid');
  if (!grid) return;

  let filtered = [...TradeState.trades];

  // Check URL params for target trade: ?trade=... or ?id=...
  const urlParams = new URLSearchParams(window.location.search);
  const targetTradeId = urlParams.get('trade') || urlParams.get('id') || urlParams.get('tradeId');

  // If a specific trade was selected from Home, bring it to the very TOP!
  let targetedTrade = null;
  if (targetTradeId) {
    const targetIndex = filtered.findIndex(t => 
      (t.tradeId && t.tradeId.toString().toLowerCase() === targetTradeId.toLowerCase()) || 
      (t._id && t._id.toString().toLowerCase() === targetTradeId.toLowerCase())
    );
    if (targetIndex > -1) {
      [targetedTrade] = filtered.splice(targetIndex, 1);
      // Place at the very TOP
      filtered.unshift(targetedTrade);
    }
  }

  // Filter by status (WIN / FAIR / LOSS) - but always keep the targeted trade visible if present
  if (TradeState.activeFilter !== 'all') {
    filtered = filtered.filter(t => 
      (t.calculation && t.calculation.status === TradeState.activeFilter) || 
      (targetedTrade && (t.tradeId === targetedTrade.tradeId || t._id === targetedTrade._id))
    );
  }

  // Filter by search term
  if (TradeState.searchQuery) {
    const q = TradeState.searchQuery.toLowerCase();
    filtered = filtered.filter(t => {
      const matchGive = t.giveItems && t.giveItems.some(i => i.name.toLowerCase().includes(q));
      const matchWant = t.wantItems && t.wantItems.some(i => i.name.toLowerCase().includes(q));
      const matchUser = t.creatorName && t.creatorName.toLowerCase().includes(q);
      const matchNote = t.note && t.note.toLowerCase().includes(q);
      return matchGive || matchWant || matchUser || matchNote;
    });
  }

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="feed-empty-state">
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#64748B" stroke-width="1.5"><circle cx="12" cy="12" r="10"></circle><path d="M16 16s-1.5-2-4-2-4 2-4 2M9 9h.01M15 9h.01"></path></svg>
        <h3>No Matching Trade Offers</h3>
        <p>No community offers match your active filter. Try resetting filters or create a new trade proposal!</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(trade => {
    const isTarget = targetedTrade && (
      (trade.tradeId && trade.tradeId.toString().toLowerCase() === targetedTrade.tradeId?.toString().toLowerCase()) ||
      (trade._id && trade._id.toString().toLowerCase() === targetedTrade._id?.toString().toLowerCase())
    );
    return createTradeCardHTML(trade, isTarget);
  }).join('');

  // Attach event listeners for contact & delete
  grid.querySelectorAll('.btn-trade-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      const tradeId = btn.getAttribute('data-trade-id');
      deleteTradeOffer(tradeId);
    });
  });

  grid.querySelectorAll('.btn-trade-contact').forEach(btn => {
    btn.addEventListener('click', () => {
      const tradeId = btn.getAttribute('data-trade-id');
      const trade = TradeState.trades.find(t => t.tradeId === tradeId);
      if (trade) openContactModal(trade);
    });
  });

  // Smooth scroll to the targeted trade at top
  if (targetTradeId && targetedTrade) {
    setTimeout(() => {
      const targetCard = grid.querySelector('.selected-focus-trade') || grid.querySelector(`[data-trade-id="${targetedTrade.tradeId}"]`);
      if (targetCard) {
        targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 220);
  }
}

function createTradeCardHTML(trade, isTarget = false) {
  const calc = trade.calculation || { status: 'FAIR', diffValue: 0, diffPercent: 0 };
  const statusClass = calc.status === 'WIN' ? 'status-win' : (calc.status === 'LOSS' ? 'status-loss' : 'status-fair');
  const statusLabel = calc.status === 'WIN' ? '🟢 WIN / PROFIT' : (calc.status === 'LOSS' ? '🔴 OVERPAY' : '🔵 FAIR DEAL');

  const currentUserEmail = TradeState.currentUser ? TradeState.currentUser.email.toLowerCase() : '';
  const isOwner = currentUserEmail && trade.creatorEmail && currentUserEmail === trade.creatorEmail.toLowerCase();
  const isStaff = TradeState.currentUser && (TradeState.currentUser.role === 'admin' || TradeState.currentUser.role === 'moderator');

  const relativeTime = getRelativeTimeString(new Date(trade.createdAt));

  return `
    <article class="feed-trade-card ${statusClass} ${isTarget ? 'selected-focus-trade' : ''}" data-trade-id="${trade.tradeId}">
      ${isTarget ? `
        <div class="selected-trade-banner" style="background: linear-gradient(135deg, rgba(168, 85, 247, 0.32) 0%, rgba(59, 130, 246, 0.22) 100%); border: 1.5px solid rgba(192, 132, 252, 0.55); border-radius: 12px; padding: 0.5rem 0.95rem; margin-bottom: 0.95rem; display: flex; align-items: center; justify-content: space-between; font-size: 0.8rem; font-weight: 800; color: #F3E8FF; box-shadow: 0 0 20px rgba(168, 85, 247, 0.3);">
          <span style="display: inline-flex; align-items: center; gap: 7px;">
            <span style="font-size: 1.05rem;">🎯</span>
            <span style="letter-spacing: 0.04em;">SELECTED TRADE OFFER</span>
          </span>
          <span style="color: #93C5FD; font-size: 0.72rem; font-weight: 700; background: rgba(59, 130, 246, 0.25); padding: 0.2rem 0.6rem; border-radius: 999px; border: 1px solid rgba(147, 197, 253, 0.3);">VIEWED FROM HOME</span>
        </div>
      ` : ''}
      <!-- Card Header: User Info -->
      <header class="feed-card-header">
        <a href="/profile?email=${encodeURIComponent(trade.creatorEmail || '')}&user=${encodeURIComponent(trade.creatorName || '')}" class="trader-meta" style="text-decoration: none; cursor: pointer;" title="View ${escapeHTML(trade.creatorName || 'Trader')}'s Profile & Trades">
          <span class="trader-avatar">
            ${(trade.creatorName || 'T').charAt(0).toUpperCase()}
          </span>
          <div>
            <div class="trader-name-row">
              <span class="trader-name">${escapeHTML(trade.creatorName || 'Community Trader')}</span>
              ${trade.creatorRole && trade.creatorRole !== 'user' ? `<span class="badge-role ${trade.creatorRole}">${trade.creatorRole.toUpperCase()}</span>` : ''}
            </div>
            <span class="trade-time">${relativeTime}</span>
          </div>
        </a>

        <div class="feed-card-badge ${statusClass}">
          ${statusLabel}
        </div>
      </header>

      <!-- Card Exchange Body (Give vs Want) -->
      <div class="feed-card-body">
        <!-- Give Side -->
        <div class="feed-column give">
          <div class="feed-col-header">
            <span>OFFERING (GIVE)</span>
            <span class="feed-col-val">💎 ${(trade.giveTotalValue || 0).toLocaleString()}</span>
          </div>
          <div class="feed-items-row">
            ${trade.giveItems && trade.giveItems.length > 0 ? trade.giveItems.map(item => `
              <div class="feed-mini-item" title="${escapeHTML(item.name)} (💎 ${item.value.toLocaleString()})">
                <img src="${item.image}" alt="${escapeHTML(item.name)}" onerror="this.src='/logo.png'">
                <span class="mini-val">💎 ${(item.value || 0).toLocaleString()}</span>
              </div>
            `).join('') : '<span style="color: #64748B; font-size: 0.8rem;">No items</span>'}
          </div>
        </div>

        <!-- Exchange Divider Icon -->
        <div class="feed-exchange-divider">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"></path></svg>
        </div>

        <!-- Want Side -->
        <div class="feed-column want">
          <div class="feed-col-header">
            <span>WANTING (RECEIVE)</span>
            <span class="feed-col-val">💎 ${(trade.wantTotalValue || 0).toLocaleString()}</span>
          </div>
          <div class="feed-items-row">
            ${trade.wantItems && trade.wantItems.length > 0 ? trade.wantItems.map(item => `
              <div class="feed-mini-item" title="${escapeHTML(item.name)} (💎 ${item.value.toLocaleString()})">
                <img src="${item.image}" alt="${escapeHTML(item.name)}" onerror="this.src='/logo.png'">
                <span class="mini-val">💎 ${(item.value || 0).toLocaleString()}</span>
              </div>
            `).join('') : '<span style="color: #64748B; font-size: 0.8rem;">No items</span>'}
          </div>
        </div>
      </div>

      <!-- Trade Note -->
      ${trade.note ? `
        <div class="feed-trade-note">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
          <span>"${escapeHTML(trade.note)}"</span>
        </div>
      ` : ''}

      <!-- Card Footer Actions -->
      <footer class="feed-card-footer">
        <div class="feed-calc-diff">
          <span>Diff: <strong>${calc.diffValue >= 0 ? '+' : ''}${(calc.diffValue || 0).toLocaleString()}</strong> (${calc.diffPercent >= 0 ? '+' : ''}${calc.diffPercent || 0}%)</span>
        </div>

        <div class="feed-actions-group">
          ${isOwner || isStaff ? `
            <button type="button" class="btn-trade-delete" data-trade-id="${trade.tradeId}" title="Cancel your trade offer">
              Cancel Trade
            </button>
          ` : ''}
          <button type="button" class="btn-trade-contact" data-trade-id="${trade.tradeId}">
            Contact Trader
          </button>
        </div>
      </footer>
    </article>
  `;
}

// ==========================================
// Delete Trade Offer
// ==========================================
async function deleteTradeOffer(tradeId) {
  if (!confirm('Are you sure you want to cancel and remove this trade offer?')) return;

  try {
    const res = await fetch(`/api/trades/${tradeId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requesterEmail: TradeState.currentUser ? TradeState.currentUser.email : '',
        requesterRole: TradeState.currentUser ? TradeState.currentUser.role : 'user'
      })
    });

    const data = await res.json();
    if (res.ok && data.success) {
      TradeState.trades = TradeState.trades.filter(t => t.tradeId !== tradeId);
      renderTradesFeed();
      showFloatingToast('Trade offer cancelled successfully.');
    } else {
      alert(data.error || 'Could not cancel trade.');
    }
  } catch (err) {
    console.error('Delete error:', err);
    alert('Network error communicating with server.');
  }
}

// ==========================================
// Blox Fruits / Pet Simulator Trade Calculator Logic
// ==========================================
function renderCalculatorSlots() {
  const giveGrid = document.getElementById('give-slots-grid');
  const wantGrid = document.getElementById('want-slots-grid');

  if (giveGrid) {
    giveGrid.innerHTML = renderSlotGroupHTML(TradeState.giveItems, 'give');
    giveGrid.querySelectorAll('.slot-remove-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.getAttribute('data-index'));
        removeCalculatorItem('give', idx);
      });
    });
    giveGrid.querySelectorAll('.trade-slot.empty').forEach(slot => {
      slot.addEventListener('click', () => openItemPicker('give'));
    });
  }

  if (wantGrid) {
    wantGrid.innerHTML = renderSlotGroupHTML(TradeState.wantItems, 'want');
    wantGrid.querySelectorAll('.slot-remove-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.getAttribute('data-index'));
        removeCalculatorItem('want', idx);
      });
    });
    wantGrid.querySelectorAll('.trade-slot.empty').forEach(slot => {
      slot.addEventListener('click', () => openItemPicker('want'));
    });
  }

  updateCalculatorLiveAnalysis();
}

function renderSlotGroupHTML(items, side) {
  const totalSlots = 4;
  let html = '';

  for (let i = 0; i < totalSlots; i++) {
    if (items[i]) {
      const item = items[i];
      html += `
        <div class="trade-slot filled ${item.rarity ? item.rarity.toLowerCase() : 'legendary'}">
          <button type="button" class="slot-remove-btn" data-index="${i}" title="Remove item">&times;</button>
          <img src="${item.image || item.imageUrl || item.cloudinaryUrl || '/logo.png'}" alt="${escapeHTML(item.name)}" onerror="this.src='/logo.png'">
          <div class="slot-info">
            <span class="slot-name">${escapeHTML(item.name)}</span>
            <span class="slot-val">💎 ${(Number(item.value) || 0).toLocaleString()}</span>
          </div>
        </div>
      `;
    } else {
      html += `
        <div class="trade-slot empty" title="Click to add item to ${side.toUpperCase()}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"></path></svg>
          <span>+ Add Item</span>
        </div>
      `;
    }
  }

  return html;
}

function removeCalculatorItem(side, index) {
  if (side === 'give') {
    TradeState.giveItems.splice(index, 1);
  } else {
    TradeState.wantItems.splice(index, 1);
  }
  renderCalculatorSlots();
}

function updateCalculatorLiveAnalysis() {
  const giveSubtotalEl = document.getElementById('give-subtotal');
  const wantSubtotalEl = document.getElementById('want-subtotal');
  const indicatorBox = document.getElementById('calc-indicator-box');
  const statusBadge = document.getElementById('calc-status-badge');
  const diffValEl = document.getElementById('calc-diff-value');
  const diffPercentEl = document.getElementById('calc-diff-percent');
  const diffSummaryEl = document.getElementById('calc-diff-summary');

  let giveTotal = 0;
  TradeState.giveItems.forEach(i => giveTotal += Number(i.value) || 0);

  let wantTotal = 0;
  TradeState.wantItems.forEach(i => wantTotal += Number(i.value) || 0);

  if (giveSubtotalEl) giveSubtotalEl.textContent = `💎 ${giveTotal.toLocaleString()}`;
  if (wantSubtotalEl) wantSubtotalEl.textContent = `💎 ${wantTotal.toLocaleString()}`;

  const hasGiveItems = TradeState.giveItems.length > 0;
  const hasWantItems = TradeState.wantItems.length > 0;

  // 1. Both sides are empty
  if (!hasGiveItems && !hasWantItems) {
    if (diffValEl) diffValEl.textContent = '0';
    if (diffPercentEl) diffPercentEl.textContent = '0%';
    if (statusBadge) statusBadge.textContent = 'SELECT ITEMS';
    if (diffSummaryEl) diffSummaryEl.textContent = 'Add items to both sides to calculate trading balance.';
    if (indicatorBox) indicatorBox.className = 'calc-indicator-box status-empty';
    return;
  }

  // 2. User added items only to GIVE, waiting for WANT items
  if (hasGiveItems && !hasWantItems) {
    if (diffValEl) diffValEl.textContent = '---';
    if (diffPercentEl) diffPercentEl.textContent = 'Awaiting Want';
    if (statusBadge) statusBadge.textContent = 'ADD WANT ITEMS';
    if (diffSummaryEl) diffSummaryEl.textContent = 'Now select items in YOU WANT to calculate profit or loss.';
    if (indicatorBox) indicatorBox.className = 'calc-indicator-box status-waiting';
    return;
  }

  // 3. User added items only to WANT, waiting for GIVE items
  if (!hasGiveItems && hasWantItems) {
    if (diffValEl) diffValEl.textContent = '---';
    if (diffPercentEl) diffPercentEl.textContent = 'Awaiting Give';
    if (statusBadge) statusBadge.textContent = 'ADD GIVE ITEMS';
    if (diffSummaryEl) diffSummaryEl.textContent = 'Now select items in YOU GIVE to calculate profit or loss.';
    if (indicatorBox) indicatorBox.className = 'calc-indicator-box status-waiting';
    return;
  }

  // 4. BOTH sides have items! Now perform real-time calculation
  const diff = wantTotal - giveTotal;
  let percent = 0;
  if (giveTotal > 0) {
    percent = Math.round((diff / giveTotal) * 100);
  }

  if (diffValEl) diffValEl.textContent = (diff >= 0 ? '+' : '') + diff.toLocaleString();
  if (diffPercentEl) diffPercentEl.textContent = (percent >= 0 ? '+' : '') + percent + '%';

  // Evaluate Trade Status:
  // WIN: Asking for >10% more than giving
  // LOSS: Offering >10% more than receiving
  // FAIR: Within 10%
  let status = 'FAIR TRADE';
  let summary = 'Fair & balanced trade! Both values are nearly equivalent.';
  let boxClass = 'calc-indicator-box status-fair';

  if (diff > (giveTotal * 0.1)) {
    status = 'WIN / PROFIT';
    summary = `You are gaining +${diff.toLocaleString()} value (+${percent}% profit) in this exchange!`;
    boxClass = 'calc-indicator-box status-win';
  } else if (diff < -(giveTotal * 0.1)) {
    status = 'LOSS / OVERPAY';
    summary = `You are offering ${Math.abs(diff).toLocaleString()} more value than you are receiving.`;
    boxClass = 'calc-indicator-box status-loss';
  }

  if (statusBadge) statusBadge.textContent = status;
  if (diffSummaryEl) diffSummaryEl.textContent = summary;
  if (indicatorBox) indicatorBox.className = boxClass;
}

// ==========================================
// Clean SPA Slug Routing System (No Numbers/IDs)
// ==========================================
function updateTradeSlug(targetSlug, title = 'Trade Floor', push = true) {
  try {
    const current = window.location.pathname.toLowerCase();
    const cleanTarget = targetSlug.toLowerCase();
    if (current === cleanTarget) return;

    const fullTitle = `${title} | Anime Loot Hub`;
    if (push) {
      window.history.pushState({ slug: targetSlug }, fullTitle, targetSlug);
    } else {
      window.history.replaceState({ slug: targetSlug }, fullTitle, targetSlug);
    }
    document.title = fullTitle;
  } catch (e) {
    console.warn('Slug update notice:', e);
  }
}

function switchTradeTab(viewName, updateUrl = true) {
  const commSection = document.getElementById('community-trades-section');
  const calcSection = document.getElementById('trade-calculator-section');
  const btnFeed = document.getElementById('btn-scroll-feed');
  const btnCalc = document.getElementById('btn-open-calculator');

  const isCalc = viewName === 'calculator' || viewName === 'create';

  if (isCalc) {
    if (commSection) {
      commSection.style.display = 'none';
      commSection.classList.remove('trade-tab-view');
    }
    if (calcSection) {
      calcSection.style.display = 'block';
      calcSection.classList.remove('trade-tab-view');
      void calcSection.offsetWidth;
      calcSection.classList.add('trade-tab-view');
    }

    if (btnCalc) {
      btnCalc.className = 'btn-trade-primary active-trade-tab';
    }
    if (btnFeed) {
      btnFeed.className = 'btn-trade-secondary';
    }

    if (updateUrl) {
      updateTradeSlug('/trade/create', 'Create Trade Offer');
    }
  } else {
    // Community view
    if (calcSection) {
      calcSection.style.display = 'none';
      calcSection.classList.remove('trade-tab-view');
    }
    if (commSection) {
      commSection.style.display = 'block';
      commSection.classList.remove('trade-tab-view');
      void commSection.offsetWidth;
      commSection.classList.add('trade-tab-view');
    }

    if (btnFeed) {
      btnFeed.className = 'btn-trade-primary active-trade-tab';
    }
    if (btnCalc) {
      btnCalc.className = 'btn-trade-secondary';
    }

    if (updateUrl) {
      updateTradeSlug('/trade/community', 'Community Offers');
    }
  }
}

function handleTradeSlugRouting() {
  const path = window.location.pathname.toLowerCase();

  // 1. /trade/add-item or /trade/add-item/give or /trade/add-item/want
  if (path.includes('/add-item')) {
    switchTradeTab('calculator', false);
    const side = path.includes('want') ? 'want' : 'give';
    openItemPicker(side, false);
    return;
  }

  // 2. /trade/create or /trade/calculator
  if (path === '/trade/create' || path === '/trade/calculator') {
    closeItemPicker(false);
    closeContactModal(false);
    switchTradeTab('calculator', false);
    return;
  }

  // 3. /trade/community or /trade/offers
  if (path === '/trade/community' || path === '/trade/offers') {
    closeItemPicker(false);
    closeContactModal(false);
    switchTradeTab('community', false);
    return;
  }

  // 4. /trade/filter/:type
  if (path.includes('/trade/filter/')) {
    const filter = path.split('/trade/filter/')[1]?.replace(/\/$/, '').toUpperCase();
    if (['WIN', 'FAIR', 'LOSS'].includes(filter)) {
      TradeState.activeFilter = filter;
      document.querySelectorAll('.feed-filter-pill').forEach(p => {
        p.classList.toggle('active', p.getAttribute('data-filter') === filter);
      });
      renderTradesFeed();
      closeItemPicker(false);
      closeContactModal(false);
      switchTradeTab('community', false);
      return;
    }
  }

  // 5. Default /trade -> show Community Offers tab
  closeItemPicker(false);
  closeContactModal(false);
  switchTradeTab('community', false);
}

// ==========================================
// Item Picker Modal Logic
// ==========================================
function openItemPicker(targetSide, pushSlug = true) {
  TradeState.activePickerTarget = targetSide;
  TradeState.pickerSelectedIds.clear();

  if (pushSlug) {
    updateTradeSlug(`/trade/add-item/${targetSide}`, `Add ${targetSide.toUpperCase()} Items`);
  }

  const modal = document.getElementById('modal-item-picker');
  const targetBadge = document.getElementById('picker-target-badge');

  if (targetBadge) {
    targetBadge.textContent = targetSide === 'give' ? 'SELECTING FOR YOU GIVE' : 'SELECTING FOR YOU WANT';
    targetBadge.style.background = targetSide === 'give' ? 'rgba(0, 240, 255, 0.15)' : 'rgba(99, 102, 241, 0.15)';
    targetBadge.style.color = targetSide === 'give' ? '#00F0FF' : '#818CF8';
  }

  // Pre-select items already added on this side
  const currentList = targetSide === 'give' ? TradeState.giveItems : TradeState.wantItems;
  currentList.forEach(item => TradeState.pickerSelectedIds.add(item._id));

  renderPickerGrid();
  updatePickerCount();

  if (modal) modal.style.display = 'flex';
}

function closeItemPicker(restoreSlug = true) {
  const modal = document.getElementById('modal-item-picker');
  if (modal) modal.style.display = 'none';
  if (restoreSlug) {
    updateTradeSlug('/trade/create', 'Create Trade Offer');
  }
}

function renderPickerGrid() {
  const grid = document.getElementById('picker-items-grid');
  if (!grid) return;

  const search = (document.getElementById('picker-search-input')?.value || '').toLowerCase().trim();
  const activeCatPill = document.querySelector('.picker-cat-pill.active');
  const cat = activeCatPill ? activeCatPill.getAttribute('data-cat') : 'all';

  let items = TradeState.catalogItems;

  if (cat !== 'all') {
    items = items.filter(i => (i.category || '').toLowerCase() === cat.toLowerCase());
  }

  if (search) {
    items = items.filter(i => i.name.toLowerCase().includes(search));
  }

  if (items.length === 0) {
    grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 2rem; color: #64748B;">No items match your filter.</div>`;
    return;
  }

  grid.innerHTML = items.map(item => {
    const isSelected = TradeState.pickerSelectedIds.has(item._id);
    return `
      <div class="picker-item-card ${isSelected ? 'selected' : ''}" data-id="${item._id}">
        <span class="picker-check">${isSelected ? '✓' : ''}</span>
        <img src="${item.image || item.imageUrl || item.cloudinaryUrl || '/logo.png'}" alt="${escapeHTML(item.name)}" onerror="this.src='/logo.png'">
        <div class="picker-item-name">${escapeHTML(item.name)}</div>
        <div class="picker-item-val">💎 ${(Number(item.value) || 0).toLocaleString()}</div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('.picker-item-card').forEach(card => {
    card.addEventListener('click', () => {
      const id = card.getAttribute('data-id');
      if (TradeState.pickerSelectedIds.has(id)) {
        TradeState.pickerSelectedIds.delete(id);
      } else {
        if (TradeState.pickerSelectedIds.size >= 4) {
          alert('You can select a maximum of 4 items per side.');
          return;
        }
        TradeState.pickerSelectedIds.add(id);
      }
      renderPickerGrid();
      updatePickerCount();
    });
  });
}

function updatePickerCount() {
  const countEl = document.getElementById('picker-selected-count');
  if (countEl) {
    countEl.textContent = `${TradeState.pickerSelectedIds.size} / 4 items selected`;
  }
}

function confirmPickerSelection() {
  const selectedItems = [];
  TradeState.pickerSelectedIds.forEach(id => {
    const found = TradeState.catalogItems.find(i => i._id === id);
    if (found) selectedItems.push(found);
  });

  if (TradeState.activePickerTarget === 'give') {
    TradeState.giveItems = selectedItems;
  } else {
    TradeState.wantItems = selectedItems;
  }

  closeItemPicker();
  renderCalculatorSlots();
}

// ==========================================
// Publish Trade to Live Community Floor
// ==========================================
async function publishTrade() {
  const alertBox = document.getElementById('calc-alert-box');
  const alertText = document.getElementById('calc-alert-text');
  const publishBtn = document.getElementById('btn-publish-trade');

  const showAlert = (msg, isError = true) => {
    if (!alertBox || !alertText) return;
    alertText.textContent = msg;
    alertBox.style.display = 'block';
    alertBox.className = `calc-alert-box ${isError ? 'error' : 'success'}`;
    alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const hideAlert = () => {
    if (alertBox) alertBox.style.display = 'none';
  };

  hideAlert();

  // 1. Check Auth
  if (!TradeState.currentUser) {
    showAlert('Please sign in or create an account to publish trades to the live floor!');
    setTimeout(() => {
      window.location.href = '/login.html';
    }, 1200);
    return;
  }

  // 2. Validate Items
  if (TradeState.giveItems.length === 0) {
    showAlert('Please add at least 1 item in YOU GIVE (Your Offer).');
    return;
  }

  if (TradeState.wantItems.length === 0) {
    showAlert('Please add at least 1 item in YOU WANT (Requested Loot).');
    return;
  }

  const noteInput = document.getElementById('trade-note-input');
  const note = noteInput ? noteInput.value.trim() : '';

  const payload = {
    userEmail: TradeState.currentUser.email,
    requesterEmail: TradeState.currentUser.email,
    giveItemIds: TradeState.giveItems.map(i => i._id),
    wantItemIds: TradeState.wantItems.map(i => i._id),
    note
  };

  publishBtn.disabled = true;
  publishBtn.textContent = 'Publishing to Live Floor...';

  try {
    const res = await fetch('/api/trades', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': TradeState.authToken ? `Bearer ${TradeState.authToken}` : ''
      },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (res.ok && data.success) {
      if (data.isPending) {
        showAlert('Trade proposal submitted for review! An Admin or Moderator will review and approve it before it appears on the Live Floor. ⏳', false);
      } else {
        showAlert('Trade published successfully to the Live Community Floor! 🎉', false);
      }

      // Reset calculator
      TradeState.giveItems = [];
      TradeState.wantItems = [];
      if (noteInput) noteInput.value = '';
      renderCalculatorSlots();

      // Switch to Community Feed tab so user can see their newly posted trade on the floor
      setTimeout(() => {
        if (!data.isPending) {
          switchTradeTab('community', true);
        }
        publishBtn.disabled = false;
        publishBtn.innerHTML = `
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"></path></svg>
          <span>Post Trade to Live Community Floor</span>
        `;
      }, 1000);
    } else {
      showAlert(data.error || 'Failed to publish trade.');
      publishBtn.disabled = false;
      publishBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"></path></svg>
        <span>Post Trade to Live Community Floor</span>
      `;
    }
  } catch (err) {
    console.error('Publish error:', err);
    showAlert('Network error communicating with auth/trade server.');
    publishBtn.disabled = false;
    publishBtn.innerHTML = `
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"></path></svg>
      <span>Post Trade to Live Community Floor</span>
    `;
  }
}

// ==========================================
// Contact Trader Modal
// ==========================================
function openContactModal(trade, pushSlug = true) {
  if (pushSlug) {
    updateTradeSlug('/trade/contact', 'Contact Trader');
  }

  const modal = document.getElementById('modal-contact-trader');
  const content = document.getElementById('contact-trader-content');
  if (!modal || !content) return;

  content.innerHTML = `
    <div style="background: #0E1424; border: 1px solid #1E293B; border-radius: 12px; padding: 1.25rem; margin-bottom: 1rem;">
      <div style="font-weight: 800; font-size: 1.1rem; color: #FFFFFF; margin-bottom: 0.25rem;">
        ${escapeHTML(trade.creatorName || 'Trader')}
      </div>
      <div style="color: #64748B; font-size: 0.85rem; margin-bottom: 0.85rem;">
        Registered Trader (${trade.creatorRole ? trade.creatorRole.toUpperCase() : 'USER'})
      </div>
      <div style="display: flex; flex-direction: column; gap: 0.5rem; font-size: 0.9rem;">
        <div><strong>Email:</strong> <a href="mailto:${escapeHTML(trade.creatorEmail)}" style="color: #00F0FF; text-decoration: none;">${escapeHTML(trade.creatorEmail)}</a></div>
        <div><strong>Trade ID:</strong> <span style="font-family: monospace; color: #F8FAFC;">${trade.tradeId}</span></div>
        ${trade.note ? `<div><strong>Note:</strong> <em>"${escapeHTML(trade.note)}"</em></div>` : ''}
      </div>
    </div>
    <p style="font-size: 0.85rem; color: #94A3B8; margin: 0;">
      Reach out directly to this trader via email or Roblox message to execute the exchange in-game!
    </p>
  `;

  modal.style.display = 'flex';
}

function closeContactModal(restoreSlug = true) {
  const modal = document.getElementById('modal-contact-trader');
  if (modal) modal.style.display = 'none';
  if (restoreSlug) {
    updateTradeSlug('/trade/community', 'Community Offers');
  }
}

// ==========================================
// Event Listeners Setup
// ==========================================
function setupEventListeners() {
  // Hero tab switch buttons
  document.getElementById('btn-open-calculator')?.addEventListener('click', () => {
    switchTradeTab('calculator', true);
  });

  document.getElementById('btn-scroll-feed')?.addEventListener('click', () => {
    switchTradeTab('community', true);
  });

  // Calculator action buttons
  document.getElementById('btn-add-give-item')?.addEventListener('click', () => openItemPicker('give'));
  document.getElementById('btn-add-want-item')?.addEventListener('click', () => openItemPicker('want'));
  document.getElementById('btn-clear-calculator')?.addEventListener('click', () => {
    TradeState.giveItems = [];
    TradeState.wantItems = [];
    renderCalculatorSlots();
  });
  document.getElementById('btn-publish-trade')?.addEventListener('click', publishTrade);

  // Item Picker modal
  document.getElementById('btn-close-picker')?.addEventListener('click', () => closeItemPicker(true));
  document.getElementById('btn-cancel-picker')?.addEventListener('click', () => closeItemPicker(true));
  document.getElementById('btn-confirm-picker')?.addEventListener('click', confirmPickerSelection);
  document.getElementById('modal-item-picker')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-item-picker') closeItemPicker(true);
  });

  // Picker filters
  document.getElementById('picker-search-input')?.addEventListener('input', renderPickerGrid);
  document.querySelectorAll('.picker-cat-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.picker-cat-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      renderPickerGrid();
    });
  });

  // Feed filters
  document.querySelectorAll('.feed-filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.feed-filter-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      const filter = pill.getAttribute('data-filter');
      TradeState.activeFilter = filter;
      if (filter === 'all') {
        updateTradeSlug('/trade/community', 'Community Offers');
      } else {
        updateTradeSlug(`/trade/filter/${filter.toLowerCase()}`, `${filter} Offers`);
      }
      renderTradesFeed();
    });
  });

  document.getElementById('trade-search-input')?.addEventListener('input', (e) => {
    TradeState.searchQuery = e.target.value.trim();
    renderTradesFeed();
  });

  // Contact modal
  document.getElementById('btn-close-contact')?.addEventListener('click', () => closeContactModal(true));
  document.getElementById('btn-done-contact')?.addEventListener('click', () => closeContactModal(true));
  document.getElementById('modal-contact-trader')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-contact-trader') closeContactModal(true);
  });
}

// ==========================================
// Utilities
// ==========================================
function escapeHTML(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getRelativeTimeString(date) {
  if (isNaN(date.getTime())) return 'Recently';
  const now = new Date();
  const diffSec = Math.floor((now - date) / 1000);

  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function initTradeNavPillInteractions() {
  const navIsland = document.querySelector(".rscripts-nav-island");
  if (!navIsland) return;

  navIsland.querySelectorAll(".rscripts-nav-pill").forEach(pill => {
    pill.addEventListener("click", function() {
      navIsland.querySelectorAll(".rscripts-nav-pill").forEach(p => p.classList.remove("active-pill"));
      this.classList.add("active-pill");
    });
  });
}
