import express from 'express';
import {
  getItems,
  getPendingItems,
  getItemBySlugOrId,
  createItem,
  approveItem,
  rejectItem,
  deleteItem,
  buyItem
} from '../controllers/itemController.js';
import { requireStaff } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', getItems);
router.get('/pending', getPendingItems);
router.post('/buy', buyItem);
router.get('/:idOrSlug', getItemBySlugOrId);
router.post('/', createItem);

// Staff moderation
router.put('/:id/approve', requireStaff, approveItem);
router.put('/:id/reject', requireStaff, rejectItem);
router.delete('/:id', requireStaff, deleteItem);

export default router;
