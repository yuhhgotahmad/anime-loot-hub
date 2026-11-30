import http from 'http';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';

import connectDB from './config/db.js';
import cloudinary, { initCloudinary } from './config/cloudinary.js';

import authRoutes from './routes/authRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import tradeRoutes from './routes/tradeRoutes.js';
import { setWebSocketServer } from './controllers/tradeController.js';

dotenv.config();

// Connect MongoDB & Cloudinary
connectDB();
initCloudinary();

const app = express();
const server = http.createServer(app);

// Middlewares
app.use(cors({
  origin: '*',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    timestamp: new Date(),
    adminEmail: process.env.ADMIN_EMAIL,
    database: 'MongoDB Connected'
  });
});

// Image Upload Endpoint (Cloudinary)
app.post('/api/upload', async (req, res) => {
  try {
    const { image } = req.body;
    if (!image) return res.status(400).json({ success: false, error: 'No image provided.' });

    const result = await cloudinary.uploader.upload(image, {
      folder: 'anime_loot_hub/items',
      allowed_formats: ['jpg', 'png', 'jpeg', 'webp', 'svg']
    });

    return res.status(200).json({
      success: true,
      imageUrl: result.secure_url,
      publicId: result.public_id
    });
  } catch (err) {
    console.error('Cloudinary upload error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Mount MVC API Routes
app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/trades', tradeRoutes);

// Real-Time WebSocket Server
const wss = new WebSocketServer({ server });
setWebSocketServer(wss);

wss.on('connection', (ws) => {
  console.log(`🔌 [WebSocket] Client connected to Live Trade Floor (Total active: ${wss.clients.size})`);

  ws.send(JSON.stringify({
    type: 'CONNECTION_SUCCESS',
    message: 'Connected to Anime Loot Hub Real-Time Trade Stream ⚡'
  }));

  ws.on('close', () => {
    console.log(`🔌 [WebSocket] Client disconnected (Remaining: ${wss.clients.size})`);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`\n🚀 ==========================================`);
  console.log(`   ANIME LOOT HUB - MERN EXPRESS BACKEND ACTIVE`);
  console.log(`   ==========================================`);
  console.log(`   > API Base URL:      http://localhost:${PORT}/api`);
  console.log(`   > WebSocket Stream:  ws://localhost:${PORT}`);
  console.log(`   > Admin Email (ENV): ${process.env.ADMIN_EMAIL}`);
  console.log(`   > Database:          MongoDB (user_crud_db)`);
  console.log(`   ==========================================\n`);
});
