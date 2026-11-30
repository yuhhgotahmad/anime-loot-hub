import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  image: {
    type: String,
    required: true,
    trim: true
  },
  value: {
    type: Number,
    required: true,
    min: 0
  },
  category: {
    type: String,
    enum: ['Pet', 'Weapon', 'Relic', 'Armor', 'Accessory', 'Other'],
    default: 'Pet'
  },
  rarity: {
    type: String,
    enum: ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Prismatic'],
    default: 'Legendary'
  },
  demand: {
    type: String,
    default: 'High'
  },
  status: {
    type: String,
    enum: ['approved', 'pending', 'rejected'],
    default: 'approved'
  },
  submittedByEmail: {
    type: String,
    default: 'system'
  },
  approvedBy: {
    type: String,
    default: null
  },
  approvedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

const Item = mongoose.model('Item', itemSchema);
export default Item;
