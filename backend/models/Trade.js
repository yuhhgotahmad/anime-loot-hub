import mongoose from 'mongoose';

const tradeItemSubSchema = new mongoose.Schema({
  itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Item' },
  name: { type: String, required: true },
  image: { type: String, default: '' },
  value: { type: Number, required: true, default: 0 },
  rarity: { type: String, default: 'Legendary' },
  category: { type: String, default: 'Weapon' },
  demand: { type: String, default: 'High' }
}, { _id: false });

const tradeSchema = new mongoose.Schema({
  tradeId: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  creatorName: {
    type: String,
    default: 'Trader'
  },
  creatorEmail: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },
  creatorRole: {
    type: String,
    enum: ['admin', 'moderator', 'user'],
    default: 'user'
  },
  creatorAvatar: {
    type: String,
    default: ''
  },
  giveItems: [tradeItemSubSchema],
  giveTotalValue: {
    type: Number,
    required: true,
    default: 0
  },
  wantItems: [tradeItemSubSchema],
  wantTotalValue: {
    type: Number,
    required: true,
    default: 0
  },
  calculation: {
    diffValue: { type: Number, default: 0 },
    diffPercent: { type: Number, default: 0 },
    status: { type: String, enum: ['WIN', 'FAIR', 'LOSS'], default: 'FAIR' },
    summary: { type: String, default: 'Fair Equal Trade' }
  },
  note: {
    type: String,
    maxlength: 150,
    default: ''
  },
  status: {
    type: String,
    enum: ['active', 'pending', 'rejected', 'completed', 'cancelled'],
    default: 'pending'
  },
  approvedBy: {
    type: String,
    default: null
  },
  approvedAt: {
    type: Date,
    default: null
  },
  rejectedBy: {
    type: String,
    default: null
  },
  rejectedAt: {
    type: Date,
    default: null
  },
  views: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

const Trade = mongoose.model('Trade', tradeSchema);
export default Trade;
