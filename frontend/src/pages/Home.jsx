import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ItemCard from '../components/ItemCard';
import AddItemModal from '../components/AddItemModal';
import { fetchItems } from '../services/api';

export default function Home() {
  const [items, setItems] = useState([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const location = useLocation();

  const loadItems = async () => {
    try {
      setLoading(true);
      const data = await fetchItems('approved');
      setItems(data.items || []);
    } catch (err) {
      console.error('Failed to load items:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  useEffect(() => {
    if (location.pathname === '/loot-items' || location.pathname === '/values') {
      setActiveCategory('All');
      setTimeout(() => {
        document.getElementById('loot-items')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [location.pathname]);

  const filteredItems = activeCategory === 'All' 
    ? items 
    : items.filter(i => (i.category || '').toLowerCase() === activeCategory.toLowerCase());

  return (
    <div>
      <Navbar />

      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-badge">⚡ Official Roblox & Anime Loot Platform</div>
        <h1 className="hero-title">Track, Value &amp; Discover Exclusive Anime Loot</h1>
        <p className="hero-desc">
          Explore real-time trading values, live demand stats, and post your own anime items to trade with the community!
        </p>
        <button 
          type="button" 
          onClick={() => document.getElementById('loot-items')?.scrollIntoView({ behavior: 'smooth' })}
          className="btn-action-3d hero-cta" 
          style={{ fontSize: '1rem', padding: '0.85rem 1.75rem', cursor: 'pointer' }}
        >
          Browse Loot Items &rarr;
        </button>
      </section>

      {/* Live Loot Catalog Section */}
      <main className="store-container" id="loot-items">
        <div className="section-bar">
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#F8FAFC', letterSpacing: '-0.02em' }}>
              Live Loot Catalog
            </h2>
            <p style={{ fontSize: '0.875rem', color: '#94A3B8', marginTop: '0.2rem' }}>
              Click any item card to view real-time trading values &amp; stats
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button 
              type="button" 
              onClick={() => setIsModalOpen(true)}
              className="btn-action-3d" 
              style={{ padding: '0.55rem 1.15rem', fontSize: '0.875rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <span style={{ fontSize: '1rem', lineHeight: 1 }}>➕</span> Add Item
            </button>

            <div className="filter-pills">
              {['All', 'Pet', 'Weapon', 'Relic'].map(cat => (
                <button
                  key={cat}
                  type="button"
                  className={`filter-btn ${activeCategory.toLowerCase() === cat.toLowerCase() ? 'active' : ''}`}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat === 'All' ? 'All Items' : `${cat}s`}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Real-time Items Grid */}
        <div className="items-grid">
          {loading ? (
            <p style={{ color: '#94A3B8', padding: '2rem' }}>Loading live catalog...</p>
          ) : filteredItems.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '3.5rem', background: 'rgba(14, 21, 42, 0.45)', border: '1.5px dashed rgba(255, 255, 255, 0.15)', borderRadius: '16px' }}>
              <p style={{ fontWeight: 800, color: '#F8FAFC', fontSize: '1.1rem' }}>No items in this category yet.</p>
            </div>
          ) : (
            filteredItems.map(item => <ItemCard key={item._id} item={item} />)
          )}
        </div>
      </main>

      <AddItemModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onItemAdded={loadItems} 
      />
    </div>
  );
}
