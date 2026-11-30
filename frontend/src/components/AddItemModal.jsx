import React, { useState } from 'react';
import { createItem, getCurrentUser } from '../services/api';

export default function AddItemModal({ isOpen, onClose, onItemAdded }) {
  const [name, setName] = useState('');
  const [image, setImage] = useState('');
  const [value, setValue] = useState('');
  const [category, setCategory] = useState('Pet');
  const [rarity, setRarity] = useState('Legendary');
  const [demand, setDemand] = useState('High');
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !image || !value) {
      setAlert({ type: 'error', message: 'Please fill in Name, Image URL, and Value.' });
      return;
    }

    setLoading(true);
    setAlert(null);
    try {
      const user = getCurrentUser();
      const res = await createItem({
        name,
        image,
        value: Number(value),
        category,
        rarity,
        demand,
        submittedByEmail: user?.email || 'community'
      });

      setAlert({ type: 'success', message: res.message || 'Item submitted successfully!' });
      setTimeout(() => {
        onItemAdded();
        onClose();
      }, 1000);
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay active" style={{ display: 'flex' }} onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '480px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Post New Loot Item</h2>
          <p className="modal-desc">Share rare anime items or pets with the trading community.</p>
        </div>

        {alert && (
          <div className={`alert-box active ${alert.type === 'success' ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: '1rem' }}>
            <span className="alert-content">{alert.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" style={{ gap: '0.85rem' }}>
          <div className="form-group">
            <label className="form-label">Item / Pet Name</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. Shadow Phoenix Pet" 
              value={name} 
              onChange={e => setName(e.target.value)} 
              required 
            />
          </div>

          <div className="form-group">
            <label className="form-label">Image URL</label>
            <input 
              type="url" 
              className="form-input" 
              placeholder="https://..." 
              value={image} 
              onChange={e => setImage(e.target.value)} 
              required 
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="form-group">
              <label className="form-label">Trading Value (💎)</label>
              <input 
                type="number" 
                className="form-input" 
                placeholder="50000" 
                value={value} 
                onChange={e => setValue(e.target.value)} 
                required 
              />
            </div>

            <div className="form-group">
              <label className="form-label">Category</label>
              <select className="form-input" value={category} onChange={e => setCategory(e.target.value)}>
                <option value="Pet">Pet</option>
                <option value="Weapon">Weapon</option>
                <option value="Relic">Relic</option>
                <option value="Armor">Armor</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="form-group">
              <label className="form-label">Rarity</label>
              <select className="form-input" value={rarity} onChange={e => setRarity(e.target.value)}>
                <option value="Common">Common</option>
                <option value="Rare">Rare</option>
                <option value="Legendary">Legendary</option>
                <option value="Mythic">Mythic</option>
                <option value="Prismatic">Prismatic</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Trading Demand</label>
              <select className="form-input" value={demand} onChange={e => setDemand(e.target.value)}>
                <option value="High">High</option>
                <option value="Extreme">Extreme</option>
                <option value="10/10">10/10</option>
                <option value="Medium">Medium</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
            <button type="button" className="btn-secondary" onClick={onClose} style={{ flex: 1 }}>
              Cancel
            </button>
            <button type="submit" className="btn-action-3d" disabled={loading} style={{ flex: 1, justifyContent: 'center' }}>
              {loading ? 'Submitting...' : 'Post Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
