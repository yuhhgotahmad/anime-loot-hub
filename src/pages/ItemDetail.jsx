import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { fetchItemBySlug, buyItem, getCurrentUser } from '../services/api';

export default function ItemDetail() {
  const { slug } = useParams();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [isBuying, setIsBuying] = useState(false);
  const currentUser = getCurrentUser();

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const data = await fetchItemBySlug(slug);
        setItem(data.item);
      } catch (err) {
        setAlert({ type: 'error', message: err.message });
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [slug]);

  const handleBuy = async () => {
    if (!currentUser) {
      alert('Please sign in to purchase items!');
      return;
    }
    setIsBuying(true);
    try {
      const res = await buyItem(item._id, currentUser.email);
      setAlert({ type: 'success', message: res.message || 'Item added to your cart!' });
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    } finally {
      setIsBuying(false);
    }
  };

  if (loading) {
    return (
      <div>
        <Navbar />
        <div style={{ textAlign: 'center', padding: '5rem', color: '#94A3B8' }}>Loading item details...</div>
      </div>
    );
  }

  if (!item) {
    return (
      <div>
        <Navbar />
        <div style={{ textAlign: 'center', padding: '5rem', color: '#EF4444' }}>
          <h2>Item Not Found</h2>
          <Link to="/" style={{ color: '#00F0FF', marginTop: '1rem', display: 'inline-block' }}>Back to Store</Link>
        </div>
      </div>
    );
  }

  const origVal = Number(item.value) || 0;
  const saleVal = Math.round(origVal * 0.8);

  return (
    <div>
      <Navbar />

      <div style={{ maxWidth: '1040px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <Link to="/" style={{ color: '#94A3B8', textDecoration: 'none', fontSize: '0.875rem' }}>
          &larr; Back to Catalog
        </Link>

        {alert && (
          <div className={`alert-box active ${alert.type === 'success' ? 'alert-success' : 'alert-error'}`} style={{ margin: '1rem 0' }}>
            <span className="alert-content">{alert.message}</span>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.2fr)', gap: '2.5rem', marginTop: '1.5rem' }}>
          {/* Left: Image Card */}
          <div className="product-media-card" style={{ background: 'rgba(14, 21, 42, 0.6)', border: '1px solid rgba(255, 255, 255, 0.12)', borderRadius: '24px', overflow: 'hidden', padding: '1.5rem', textAlign: 'center' }}>
            <span className="item-rarity-badge" style={{ position: 'static', display: 'inline-block', marginBottom: '1rem' }}>
              {item.rarity}
            </span>
            <img 
              src={item.image} 
              alt={item.name} 
              style={{ width: '100%', maxHeight: '380px', objectFit: 'contain', borderRadius: '16px' }}
              onError={(e) => { e.target.src = '/logo.png'; }}
            />
          </div>

          {/* Right: Info */}
          <div>
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#00F0FF', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              {item.category} &bull; DEMAND: {item.demand}
            </span>
            <h1 style={{ fontSize: '2.4rem', fontWeight: 900, color: '#F8FAFC', margin: '0.5rem 0 1.25rem' }}>
              {item.name}
            </h1>

            <div style={{ background: 'rgba(255, 255, 255, 0.04)', padding: '1.25rem', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', marginBottom: '1.5rem' }}>
              <div style={{ fontSize: '0.85rem', color: '#F59E0B', fontWeight: 800 }}>⚡ FLASH SALE (20% OFF)</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem', marginTop: '0.35rem' }}>
                <span style={{ fontSize: '2rem', fontWeight: 900, color: '#F8FAFC' }}>💎 {saleVal.toLocaleString()}</span>
                <span style={{ textDecoration: 'line-through', color: '#94A3B8', fontSize: '1.1rem' }}>💎 {origVal.toLocaleString()}</span>
              </div>
            </div>

            <p style={{ color: '#94A3B8', lineHeight: 1.6, fontSize: '0.95rem', marginBottom: '2rem' }}>
              Verified authentic Roblox &amp; Anime loot. Trade, collect or purchase with full real-time value indexing synced with the Anime Loot Hub network.
            </p>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button 
                type="button" 
                onClick={handleBuy} 
                disabled={isBuying}
                className="btn-action-3d" 
                style={{ flex: 1, padding: '1rem', fontSize: '1.05rem', justifyContent: 'center' }}
              >
                {isBuying ? 'Processing...' : '💎 Buy Now (Instant Unlock)'}
              </button>
              <Link 
                to="/trade" 
                className="btn-secondary" 
                style={{ flex: 1, padding: '1rem', fontSize: '1.05rem', justifyContent: 'center', textDecoration: 'none', display: 'flex', alignItems: 'center' }}
              >
                🔄 Trade this Item
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
