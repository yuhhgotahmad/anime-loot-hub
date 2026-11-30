import express from 'express';
import {
  getTrades,
  getTradeById,
  createTrade,
  approveTrade,
  rejectTrade,
  deleteTrade
} from '../controllers/tradeController.js';
import { requireStaff, requireAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', getTrades);
router.get('/:id', getTradeById);
router.post('/', createTrade);

// Staff can approve / reject trades
router.put('/:id/approve', requireStaff, approveTrade);
router.put('/:id/reject', requireStaff, rejectTrade);

// ONLY Admin can delete trades from database! (Moderator blocked with 403)
router.delete('/:id', requireAdmin, deleteTrade);

export default router;
