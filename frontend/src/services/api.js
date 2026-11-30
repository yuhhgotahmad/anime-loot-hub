// Frontend API service talking to Express MVC Backend (/api)

const API_BASE = '/api';

export const getAuthToken = () => localStorage.getItem('anime_loot_auth_token');
export const getCurrentUser = () => {
  try {
    const raw = localStorage.getItem('anime_loot_current_user');
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
};

export const setAuthSession = (token, user) => {
  localStorage.setItem('anime_loot_auth_token', token);
  localStorage.setItem('anime_loot_current_user', JSON.stringify(user));
};

export const clearAuthSession = () => {
  localStorage.removeItem('anime_loot_auth_token');
  localStorage.removeItem('anime_loot_current_user');
};

async function request(endpoint, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Server request failed');
  }
  return data;
}

// Items API
export const fetchItems = (status = 'approved') => request(`/items?status=${status}`);
export const fetchPendingItems = () => request('/items/pending');
export const fetchItemBySlug = (slug) => request(`/items/${slug}`);
export const createItem = (itemData) => request('/items', { method: 'POST', body: JSON.stringify(itemData) });
export const approveItem = (id, requester) => request(`/items/${id}/approve`, { method: 'PUT', body: JSON.stringify(requester) });
export const rejectItem = (id, requester) => request(`/items/${id}/reject`, { method: 'PUT', body: JSON.stringify(requester) });
export const deleteItem = (id) => request(`/items/${id}`, { method: 'DELETE' });
export const buyItem = (itemId, userEmail) => request('/items/buy', { method: 'POST', body: JSON.stringify({ itemId, userEmail }) });

// Trades API
export const fetchTrades = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/trades${query ? `?${query}` : ''}`);
};
export const fetchPendingTrades = () => request('/trades?status=pending');
export const createTrade = (tradeData) => request('/trades', { method: 'POST', body: JSON.stringify(tradeData) });
export const approveTrade = (id, requester) => request(`/trades/${id}/approve`, { method: 'PUT', body: JSON.stringify(requester) });
export const rejectTrade = (id, requester) => request(`/trades/${id}/reject`, { method: 'PUT', body: JSON.stringify(requester) });
export const deleteTrade = (id, requester) => request(`/trades/${id}`, { method: 'DELETE', body: JSON.stringify(requester) });

// Auth API
export const loginUser = (credentials) => request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) });
export const registerUser = (userData) => request('/auth/signup', { method: 'POST', body: JSON.stringify(userData) });
export const googleAuthLogin = (googlePayload) => request('/auth/google', { method: 'POST', body: JSON.stringify(googlePayload) });
export const fetchAllUsers = () => request('/auth/users');
export const updateUserStatus = (id, isActive) => request(`/auth/users/${id}/status`, { method: 'PUT', body: JSON.stringify({ isActive }) });
export const updateUserRole = (id, role) => request(`/auth/users/${id}/role`, { method: 'PUT', body: JSON.stringify({ role }) });
export const deleteUserAccount = (id) => request(`/auth/users/${id}`, { method: 'DELETE' });
