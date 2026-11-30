import React from 'react';
import { Link } from 'react-router-dom';

function slugify(text) {
  return (text || '')
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[\s\W-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function ItemCard({ item }) {
  const origVal = Number(item.value) || 0;
  const saleVal = Math.round(origVal * 0.8);
  const cleanSlug = slugify(item.name);

  return (
    <Link 
      to={`/item/${cleanSlug}`} 
      className="item-card-3d clickable-card" 
      style={{ textDecoration: 'none', color: 'inherit', display: 'block', position: 'relative' }}
    >
      <div className="item-image-wrap">
        <span className="item-rarity-badge">{item.rarity || 'Legendary'}</span>
        <span className="sale-badge-corner">-20% SALE</span>
        <img 
          className="item-image" 
          src={item.image ? (item.image.startsWith('http') || item.image.startsWith('data:') ? item.image : `/${item.image.replace(/^\/+/, '')}`) : 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=400'} 
          alt={item.name} 
          onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=400'; }}
        />
      </div>
      <div className="item-card-body">
        <span className="item-category-tag">
          {item.category || 'Pet'} &bull; Demand: {item.demand || 'High'}
        </span>
        <h3 className="item-name">{item.name}</h3>

        <div className="item-value-box">
          <span className="item-value-label">20% Flash Sale</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem' }}>
            <span className="item-value-num">💎 {saleVal.toLocaleString()}</span>
            <span style={{ textDecoration: 'line-through', color: '#94A3B8', fontSize: '0.8rem', fontWeight: 700 }}>
              💎 {origVal.toLocaleString()}
            </span>
          </div>
        </div>
        <p style={{ fontSize: '0.75rem', color: '#818CF8', marginTop: '0.35rem', fontWeight: 700 }}>
          View item page &rarr;
        </p>
      </div>
    </Link>
  );
}
