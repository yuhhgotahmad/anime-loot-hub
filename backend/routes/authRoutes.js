import express from 'express';
import {
  register,
  login,
  googleAuth,
  getAllUsers,
  verifySession,
  getGoogleTokenPreview,
  updateUserStatus,
  updateUserRole,
  deleteUser
} from '../controllers/authController.js';
import { requireAdmin, requireStaff } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public auth routes
router.post('/signup', register);
router.post('/login', login);
router.get('/google', googleAuth);
router.post('/google', googleAuth);
router.get('/token-preview', getGoogleTokenPreview);
router.get('/verify-session', verifySession);
router.get('/users', getAllUsers);

// Staff & Admin user management routes
router.put('/users/:id/status', requireStaff, updateUserStatus);
router.put('/users/:id/role', requireAdmin, updateUserRole);
router.delete('/users/:id', requireAdmin, deleteUser);

export default router;
