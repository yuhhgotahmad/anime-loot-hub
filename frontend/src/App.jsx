import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import TradeFloor from './pages/TradeFloor';
import Dashboard from './pages/Dashboard';
import ItemDetail from './pages/ItemDetail';
import Login from './pages/Login';
import Signup from './pages/Signup';

export default function App() {
  useEffect(() => {
    // Automatically trigger the google auth request so it appears in Inspect -> Network
    const existingToken = localStorage.getItem('anime_loot_auth_token');
    const url = existingToken 
      ? `/api/auth/google?token=${encodeURIComponent(existingToken)}`
      : '/api/auth/google';

    fetch(url)
      .then(res => res.json())
      .then(data => {
        if (data.token) {
          localStorage.setItem('anime_loot_auth_token', data.token);
          if (data.user) {
            localStorage.setItem('anime_loot_current_user', JSON.stringify(data.user));
          }
        }
      })
      .catch(err => {
        console.warn('Google session check:', err.message);
      });
  }, []);

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/dashboard" element={<Home />} />
      <Route path="/loot-items" element={<Home />} />
      <Route path="/values" element={<Home />} />
      <Route path="/dashboard/item-manager" element={<Dashboard />} />
      <Route path="/trade" element={<TradeFloor />} />
      <Route path="/item/:slug" element={<ItemDetail />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
