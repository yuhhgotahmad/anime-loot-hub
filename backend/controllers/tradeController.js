import mongoose from 'mongoose';
import Trade from '../models/Trade.js';
import Item from '../models/Item.js';
import User from '../models/User.js';
import { getRoleForEmail, resolveUser } from '../middleware/authMiddleware.js';

let wssInstance = null;

export const setWebSocketServer = (wss) => {
  wssInstance = wss;
};

export const broadcastTrade = (payload) => {
  if (!wssInstance) return;
  const data = JSON.stringify(payload);
  wssInstance.clients.forEach(client => {
    if (client.readyState === 1) { // OPEN
      client.send(data);
    }
  });
};

export const getTrades = async (req, res) => {
  try {
    const { status, filter: filterStatus, search, limit = 60 } = req.query;
    const query = {};

    if (status === 'pending') {
      query.status = 'pending';
    } else if (status === 'all') {
      // all
    } else {
      query.status = 'active'; // Default for live floor
    }

    if (filterStatus && ['WIN', 'FAIR', 'LOSS'].includes(filterStatus.toUpperCase())) {
      query['calculation.status'] = filterStatus.toUpperCase();
    }

    if (search && search.trim()) {
      const s = search.trim();
      query['$or'] = [
        { 'giveItems.name': { $regex: s, $options: 'i' } },
        { 'wantItems.name': { $regex: s, $options: 'i' } },
        { creatorName: { $regex: s, $options: 'i' } },
        { note: { $regex: s, $options: 'i' } }
      ];
    }

    const trades = await Trade.find(query).sort({ createdAt: -1 }).limit(Number(limit) || 60);
    return res.status(200).json({ success: true, count: trades.length, trades });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

export const getTradeById = async (req, res) => {
  try {
    const { id } = req.params;
    const trade = await Trade.findOne({
      $or: [
        { tradeId: id },
        ...(mongoose.Types.ObjectId.isValid(id) ? [{ _id: id }] : [])
      ]
    });

    if (!trade) return res.status(404).json({ success: false, error: "Trade not found." });
    return res.status(200).json({ success: true, trade });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

export const createTrade = async (req, res) => {
  try {
    const user = await resolveUser(req);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: "Authentication required. You must sign in or register an account before publishing trade offers."
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        blocked: true,
        error: "Account Suspended: Blocked users cannot post trades."
      });
    }

    const { giveItemIds, wantItemIds, note } = req.body;

    if (!Array.isArray(giveItemIds) || giveItemIds.length === 0) {
      return res.status(400).json({ success: false, error: "You must add at least 1 item in GIVE (Your Offer)." });
    }

    if (!Array.isArray(wantItemIds) || wantItemIds.length === 0) {
      return res.status(400).json({ success: false, error: "You must add at least 1 item in WANT (Requested Loot)." });
    }

    if (giveItemIds.length > 4 || wantItemIds.length > 4) {
      return res.status(400).json({ success: false, error: "Maximum 4 items allowed per trading side." });
    }

    const allRequestedIds = [...giveItemIds, ...wantItemIds].filter(id => mongoose.Types.ObjectId.isValid(id));
    const catalogItems = await Item.find({ _id: { $in: allRequestedIds } });

    const giveItemsFound = [];
    let giveTotalValue = 0;
    for (const gid of giveItemIds) {
      const match = catalogItems.find(i => String(i._id) === String(gid));
      if (match) {
        giveItemsFound.push({
          itemId: match._id,
          name: match.name,
          image: match.image,
          value: Number(match.value) || 0,
          rarity: match.rarity || 'Legendary',
          category: match.category || 'Weapon',
          demand: match.demand || 'High'
        });
        giveTotalValue += Number(match.value) || 0;
      }
    }

    const wantItemsFound = [];
    let wantTotalValue = 0;
    for (const wid of wantItemIds) {
      const match = catalogItems.find(i => String(i._id) === String(wid));
      if (match) {
        wantItemsFound.push({
          itemId: match._id,
          name: match.name,
          image: match.image,
          value: Number(match.value) || 0,
          rarity: match.rarity || 'Legendary',
          category: match.category || 'Weapon',
          demand: match.demand || 'High'
        });
        wantTotalValue += Number(match.value) || 0;
      }
    }

    if (giveItemsFound.length === 0 || wantItemsFound.length === 0) {
      return res.status(400).json({ success: false, error: "Selected items could not be found in the catalog." });
    }

    const diffValue = wantTotalValue - giveTotalValue;
    let diffPercent = 0;
    if (giveTotalValue > 0) {
      diffPercent = Math.round(((wantTotalValue - giveTotalValue) / giveTotalValue) * 100);
    }

    let calcStatus = 'FAIR';
    let summary = 'Fair Equal Trade';
    if (diffValue > (giveTotalValue * 0.1)) {
      calcStatus = 'WIN';
      summary = `Win / Profit (+${diffValue.toLocaleString()} Diamonds)`;
    } else if (diffValue < -(giveTotalValue * 0.1)) {
      calcStatus = 'LOSS';
      summary = `Overpay / Loss (${diffValue.toLocaleString()} Diamonds)`;
    }

    const tradeId = 'TRD-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 6).toUpperCase();

    const isStaff = user.role === 'admin' || user.role === 'moderator' || getRoleForEmail(user.email) !== 'user';
    const initialTradeStatus = isStaff ? 'active' : 'pending';

    const newTrade = await Trade.create({
      tradeId,
      userId: user._id,
      creatorName: user.name || 'Trader',
      creatorEmail: user.email,
      creatorRole: user.role || 'user',
      creatorAvatar: user.avatar || '',
      giveItems: giveItemsFound,
      giveTotalValue,
      wantItems: wantItemsFound,
      wantTotalValue,
      calculation: {
        diffValue,
        diffPercent,
        status: calcStatus,
        summary
      },
      note: (note || '').trim().slice(0, 150),
      status: initialTradeStatus,
      approvedBy: isStaff ? (user.role === 'admin' ? 'Admin' : 'Moderator') : null,
      approvedAt: isStaff ? new Date() : null
    });

    if (initialTradeStatus === 'active') {
      broadcastTrade({ type: 'NEW_TRADE', trade: newTrade });
    }

    return res.status(201).json({
      success: true,
      message: isStaff
        ? "Trade published successfully to Live Community Floor!"
        : "Trade offer submitted for review! An Admin or Moderator will review and approve it before it appears on the Live Floor.",
      trade: newTrade,
      isPending: !isStaff
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

export const approveTrade = async (req, res) => {
  try {
    const { id } = req.params;
    const trade = await Trade.findOne({
      $or: [
        { tradeId: id },
        ...(mongoose.Types.ObjectId.isValid(id) ? [{ _id: id }] : [])
      ]
    });

    if (!trade) return res.status(404).json({ success: false, error: "Trade not found." });

    trade.status = 'active';
    trade.approvedBy = req.staffRole === 'admin' ? 'Admin' : 'Moderator';
    trade.approvedAt = new Date();
    await trade.save();

    broadcastTrade({ type: 'NEW_TRADE', trade });

    return res.status(200).json({
      success: true,
      message: `Trade ${trade.tradeId} approved and published to the Live Floor!`,
      trade
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

export const rejectTrade = async (req, res) => {
  try {
    const { id } = req.params;
    const trade = await Trade.findOne({
      $or: [
        { tradeId: id },
        ...(mongoose.Types.ObjectId.isValid(id) ? [{ _id: id }] : [])
      ]
    });

    if (!trade) return res.status(404).json({ success: false, error: "Trade not found." });

    trade.status = 'rejected';
    trade.rejectedBy = req.staffRole === 'admin' ? 'Admin' : 'Moderator';
    trade.rejectedAt = new Date();
    await trade.save();

    broadcastTrade({ type: 'DELETE_TRADE', tradeId: trade.tradeId });

    return res.status(200).json({
      success: true,
      message: `Trade ${trade.tradeId} rejected and removed from pending queue.`,
      trade
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

export const deleteTrade = async (req, res) => {
  try {
    const { id } = req.params;
    const trade = await Trade.findOne({
      $or: [
        { tradeId: id },
        ...(mongoose.Types.ObjectId.isValid(id) ? [{ _id: id }] : [])
      ]
    });

    if (!trade) return res.status(404).json({ success: false, error: "Trade not found." });

    await Trade.deleteOne({ _id: trade._id });
    broadcastTrade({ type: 'DELETE_TRADE', tradeId: trade.tradeId });

    return res.status(200).json({
      success: true,
      message: `Trade ${trade.tradeId} permanently deleted from database.`
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
