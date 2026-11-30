import mongoose from 'mongoose';
import Item from '../models/Item.js';
import User from '../models/User.js';
import { getRoleForEmail } from '../middleware/authMiddleware.js';

export const getItems = async (req, res) => {
  try {
    const { status } = req.query;
    let filter = {};

    if (status === 'pending') {
      filter = { status: 'pending' };
    } else if (status === 'all') {
      filter = {};
    } else {
      filter = { status: { $in: ['approved', undefined, null] } };
    }

    const items = await Item.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, count: items.length, items });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

export const getPendingItems = async (req, res) => {
  try {
    const items = await Item.find({ status: 'pending' }).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, count: items.length, items });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

export const getItemBySlugOrId = async (req, res) => {
  try {
    const { idOrSlug } = req.params;
    let item = null;

    if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
      item = await Item.findById(idOrSlug);
    }

    if (!item) {
      const allItems = await Item.find({ status: { $in: ['approved', undefined, null] } });
      const slugify = text => (text || '').toLowerCase().replace(/[\s\W-]+/g, '-').replace(/^-+|-+$/g, '');
      item = allItems.find(i => slugify(i.name) === idOrSlug.toLowerCase());
    }

    if (!item) {
      return res.status(404).json({ success: false, error: "Item not found in catalog." });
    }

    return res.status(200).json({ success: true, item });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

export const createItem = async (req, res) => {
  try {
    const { name, image, imageUrl, value, category, rarity, demand, submittedByEmail } = req.body;
    const finalImage = image || imageUrl;

    if (!name || !finalImage || value === undefined) {
      return res.status(400).json({ success: false, error: "Name, image URL, and trading value are required." });
    }

    const email = (submittedByEmail || '').trim().toLowerCase();
    let isStaff = false;

    if (email) {
      const role = getRoleForEmail(email);
      if (role === 'admin' || role === 'moderator') isStaff = true;
      if (!isStaff) {
        const u = await User.findOne({ email });
        if (u && (u.role === 'admin' || u.role === 'moderator')) isStaff = true;
      }
    }

    const initialStatus = isStaff ? 'approved' : 'pending';

    const newItem = await Item.create({
      name: name.trim(),
      image: finalImage,
      value: Number(value) || 0,
      category: category || 'Pet',
      rarity: rarity || 'Legendary',
      demand: demand || 'High',
      status: initialStatus,
      submittedByEmail: email || 'community',
      approvedBy: isStaff ? 'Staff' : null,
      approvedAt: isStaff ? new Date() : null
    });

    return res.status(201).json({
      success: true,
      message: isStaff
        ? `Item "${newItem.name}" published to live store!`
        : `Item "${newItem.name}" submitted for Admin/Moderator review!`,
      item: newItem,
      isPending: !isStaff
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

export const approveItem = async (req, res) => {
  try {
    const { id } = req.params;
    const item = await Item.findById(id);
    if (!item) return res.status(404).json({ success: false, error: "Item not found." });

    item.status = 'approved';
    item.approvedBy = req.staffRole || 'Staff';
    item.approvedAt = new Date();
    await item.save();

    return res.status(200).json({
      success: true,
      message: `Item "${item.name}" approved and published to the live store!`,
      item
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

export const rejectItem = async (req, res) => {
  try {
    const { id } = req.params;
    const item = await Item.findById(id);
    if (!item) return res.status(404).json({ success: false, error: "Item not found." });

    await Item.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: `Item "${item.name}" has been rejected and removed.`
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

export const deleteItem = async (req, res) => {
  try {
    const { id } = req.params;
    const item = await Item.findById(id);
    if (!item) return res.status(404).json({ success: false, error: "Item not found." });

    await Item.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: `Item "${item.name}" deleted successfully.`
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

export const buyItem = async (req, res) => {
  try {
    const { itemId, userEmail } = req.body;
    if (!itemId) return res.status(400).json({ success: false, error: "Item ID is required." });

    const item = await Item.findById(itemId);
    if (!item) return res.status(404).json({ success: false, error: "Item not found." });

    let user = null;
    if (userEmail) {
      user = await User.findOne({ email: userEmail.trim().toLowerCase() });
      if (user) {
        user.cart.push({
          itemId: item._id,
          name: item.name,
          value: item.value,
          boughtAt: new Date()
        });
        await user.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: `Successfully purchased "${item.name}" for 💎 ${(item.value * 0.8).toLocaleString()} Diamonds!`,
      item,
      user: user ? { email: user.email, cartCount: user.cart.length } : null
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
