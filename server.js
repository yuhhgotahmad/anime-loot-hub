import http from 'http';
import https from 'https';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { v2 as cloudinary } from 'cloudinary';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ==========================================
// 1. Environment Configuration (.env)
// ==========================================
const envFilePath = path.join(__dirname, '.env');
if (fs.existsSync(envFilePath)) {
  try {
    const envLines = fs.readFileSync(envFilePath, 'utf8').split(/\r?\n/);
    for (const line of envLines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const eqIdx = trimmed.indexOf('=');
        const key = trimmed.slice(0, eqIdx).trim();
        const value = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
        if (key) process.env[key] = value;
      }
    }
    console.log(`📁 Loaded environment configuration from: .env`);
  } catch (err) {
    console.warn(`⚠️ Could not parse .env file:`, err.message);
  }
}

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/user_crud_db';
const JWT_SECRET = process.env.JWT_SECRET || 'anime_loot_hub_jwt_secret_google_2026';

function getAdminEmails() {
  const envAdmin = process.env.ADMIN_EMAIL || 'scripts464@gmail.com';
  return envAdmin.split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
}

function getModeratorEmails() {
  const envMod = process.env.MODERATOR_EMAIL || 'gillahmii539@gmail.com,ahmiimod@gmail.com';
  return envMod.split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
}

function getRoleForEmail(email) {
  if (!email) return 'user';
  const clean = email.trim().toLowerCase();
  if (getAdminEmails().includes(clean)) return 'admin';
  if (getModeratorEmails().includes(clean)) return 'moderator';
  return 'user';
}

// ==========================================
// 2. Cloudinary Configuration & Uploader
// ==========================================
let cloudTimeOffsetSec = 0;
function syncCloudinaryTime() {
  try {
    const req = https.get('https://api.cloudinary.com', { timeout: 4000 }, (res) => {
      if (res.headers && res.headers.date) {
        const serverEpoch = Math.round(new Date(res.headers.date).getTime() / 1000);
        const localEpoch = Math.round(Date.now() / 1000);
        cloudTimeOffsetSec = serverEpoch - localEpoch;
      }
    });
    req.on('error', () => {});
    req.on('timeout', () => { req.destroy(); });
  } catch (e) {}
}
syncCloudinaryTime();

if (process.env.CLOUDINARY_URL) {
  cloudinary.config({ cloudinary_url: process.env.CLOUDINARY_URL, secure: true });
  console.log(`☁️ Cloudinary initialized via CLOUDINARY_URL`);
} else if (process.env.CLOUDINARY_CLOUD_NAME) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true
  });
  console.log(`☁️ Cloudinary initialized for cloud: ${process.env.CLOUDINARY_CLOUD_NAME}`);
}

async function uploadToCloudinary(imageSource) {
  if (!imageSource) return imageSource;
  if (typeof imageSource === 'string' && imageSource.includes('res.cloudinary.com')) {
    return imageSource;
  }
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const cloudUrl = process.env.CLOUDINARY_URL;

  if (cloudUrl || (cloudName && apiKey && apiSecret)) {
    try {
      const timestamp = Math.round(Date.now() / 1000) + cloudTimeOffsetSec;
      const uploadRes = await cloudinary.uploader.upload(imageSource, {
        folder: 'anime_loot_hub/items',
        resource_type: 'auto',
        timestamp
      });
      return uploadRes.secure_url;
    } catch (e) {
      console.warn(`[Cloudinary] Upload fallback:`, e.message);
      return imageSource;
    }
  }
  return imageSource;
}

// ==========================================
// 3. MongoDB Connection & Schemas
// ==========================================
let isMongoConnected = false;

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, default: 'user' },
  isActive: { type: Boolean, default: true },
  authProvider: { type: String, default: 'local' },
  avatar: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', userSchema);

const itemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  image: { type: String, default: '' },
  value: { type: Number, required: true, default: 0 },
  category: { type: String, default: 'Pet' },
  rarity: { type: String, default: 'Legendary' },
  demand: { type: String, default: 'High' },
  origin: { type: String, default: 'Community Drop' },
  trend: { type: String, default: 'Stable' },
  hatchRate: { type: String, default: '1.0%' },
  age: { type: String, default: '0 days' },
  weight: { type: String, default: '1.0 kg' },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
  createdBy: { type: String, default: 'Community Member' },
  submittedByEmail: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});
const Item = mongoose.model('Item', itemSchema);

const tradeSchema = new mongoose.Schema({
  tradeId: { type: String, unique: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  creatorName: { type: String, default: 'Community Trader' },
  creatorEmail: { type: String, required: true },
  creatorRole: { type: String, default: 'user' },
  creatorAvatar: { type: String, default: '' },
  giveItems: [{
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Item' },
    name: { type: String, required: true },
    image: { type: String, default: '' },
    value: { type: Number, default: 0 },
    rarity: { type: String, default: 'Legendary' },
    category: { type: String, default: 'Weapon' },
    demand: { type: String, default: '10/10' }
  }],
  wantItems: [{
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Item' },
    name: { type: String, required: true },
    image: { type: String, default: '' },
    value: { type: Number, default: 0 },
    rarity: { type: String, default: 'Legendary' },
    category: { type: String, default: 'Weapon' },
    demand: { type: String, default: '10/10' }
  }],
  giveTotalValue: { type: Number, default: 0 },
  wantTotalValue: { type: Number, default: 0 },
  valueDiff: { type: Number, default: 0 },
  tradeVerdict: { type: String, default: 'FAIR' },
  note: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'active', 'completed', 'cancelled', 'rejected'], default: 'active' },
  offersCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});
const Trade = mongoose.model('Trade', tradeSchema);

async function connectMongoDB() {
  try {
    await mongoose.connect(MONGO_URI);
    isMongoConnected = true;
    console.log(`🍃 MongoDB Connected successfully to database: "user_crud_db"!`);
    await seedInitialUsers();
    await seedInitialItems();
  } catch (err) {
    console.error(`❌ MongoDB connection error:`, err.message);
  }
}
connectMongoDB();

async function seedInitialUsers() {
  try {
    const adminEmails = getAdminEmails();
    for (const email of adminEmails) {
      let admin = await User.findOne({ email });
      if (!admin) {
        admin = await User.create({
          name: "Admin Master",
          email,
          password: await bcrypt.hash("ahmii104109", 10),
          role: "admin",
          isActive: true,
          authProvider: "google"
        });
        console.log(`[MongoDB] Initialized Admin from ENV: ${email}`);
      } else if (admin.role !== 'admin') {
        admin.role = 'admin';
        await admin.save();
      }
    }

    const modEmails = getModeratorEmails();
    for (const email of modEmails) {
      let mod = await User.findOne({ email });
      if (!mod) {
        mod = await User.create({
          name: "Moderator",
          email,
          password: await bcrypt.hash("ahmii104109", 10),
          role: "moderator",
          isActive: true,
          authProvider: "local"
        });
        console.log(`[MongoDB] Initialized Moderator from ENV: ${email}`);
      }
    }
  } catch (err) {
    console.warn("Notice during user seed:", err.message);
  }
}

async function seedInitialItems() {
  try {
    const count = await Item.countDocuments();
    if (count === 0) {
      await Item.insertMany([
        {
          name: "Void Lightning Greatsword",
          image: "weapon_void_greatsword.png",
          value: 95000,
          category: "Weapon",
          rarity: "Prismatic",
          demand: "10/10",
          origin: "Storm Raid Boss",
          trend: "Rising",
          status: "approved",
          createdBy: "Admin"
        },
        {
          name: "Crimson Demon Blade",
          image: "weapon_crimson_blade.png",
          value: 65000,
          category: "Weapon",
          rarity: "Mythic",
          demand: "10/10",
          origin: "Blood Moon Event",
          trend: "Rising",
          status: "approved",
          createdBy: "Admin"
        },
        {
          name: "Shadow Phoenix Pet",
          image: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=400&auto=format&fit=crop&q=80",
          value: 85000,
          category: "Pet",
          rarity: "Mythic",
          demand: "Extreme",
          status: "approved",
          createdBy: "Admin"
        },
        {
          name: "Demon Slayer Katana",
          image: "https://images.unsplash.com/photo-1595590424283-b8f17842773f?w=400&auto=format&fit=crop&q=80",
          value: 45000,
          category: "Weapon",
          rarity: "Legendary",
          demand: "High",
          status: "approved",
          createdBy: "Admin"
        },
        {
          name: "Celestial Crown Halo",
          image: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=400&auto=format&fit=crop&q=80",
          value: 120000,
          category: "Relic",
          rarity: "Mythic",
          demand: "Extreme",
          status: "approved",
          createdBy: "Admin"
        }
      ]);
      console.log(`[MongoDB] Seeded starter items into "items" collection!`);
    }
  } catch (err) {
    console.warn("Notice during item seed:", err.message);
  }
}

// ==========================================
// 4. Authentic Google JWT Generator
// ==========================================
function generateGoogleJwtToken(user) {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: "https://accounts.google.com",
    azp: "417190712399-99mckonbjdrifjttgugth5ri3734baih.apps.googleusercontent.com",
    aud: "417190712399-99mckonbjdrifjttgugth5ri3734baih.apps.googleusercontent.com",
    sub: user._id ? String(user._id) : "109845729104859201948",
    email: user.email,
    email_verified: true,
    name: user.name || "Google User",
    picture: user.avatar || "https://lh3.googleusercontent.com/a/default-user",
    role: user.role || "user",
    iat: now,
    exp: now + 3600 * 24 * 7
  };

  const base64UrlEncode = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const h64 = base64UrlEncode(header);
  const p64 = base64UrlEncode(payload);
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${h64}.${p64}`).digest('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${h64}.${p64}.${sig}`;
}

// Helper to decode user from token or headers
function extractUserFromRequest(req) {
  let email = (req.query.email || req.body?.email || req.body?.requesterEmail || req.headers['x-requester-email'] || req.headers['x-user-email'] || '').trim().toLowerCase();
  let role = (req.body?.requesterRole || req.headers['x-requester-role'] || '').trim().toLowerCase();

  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  if (token && token.startsWith('ey') && token.includes('.')) {
    try {
      const parts = token.split('.');
      if (parts.length >= 2) {
        const payloadJson = Buffer.from(parts[1], 'base64').toString('utf-8');
        const payload = JSON.parse(payloadJson);
        if (payload.email) email = payload.email.toLowerCase().trim();
        if (payload.role) role = payload.role.toLowerCase().trim();
      }
    } catch (e) {}
  } else if (token && !email) {
    try {
      const dec = Buffer.from(token, 'base64').toString('utf-8');
      const m = dec.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
      if (m) email = m[1].toLowerCase();
    } catch (e) {}
  }

  if (email && !role) {
    role = getRoleForEmail(email);
  }
  return { email, role: role || 'user' };
}

// ==========================================
// 5. Express App Setup & Middlewares
// ==========================================
const app = express();
const server = http.createServer(app);

app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    timestamp: new Date(),
    adminEmail: process.env.ADMIN_EMAIL || 'scripts464@gmail.com',
    moderatorEmail: process.env.MODERATOR_EMAIL || 'ahmiimod@gmail.com',
    database: isMongoConnected ? 'MongoDB Connected (user_crud_db)' : 'Connecting...',
    architecture: 'MERN Stack (React + Express + MongoDB)'
  });
});

// ==========================================
// 6. Auth API Endpoints (Google OAuth & JWT)
// ==========================================
app.all(['/api/auth/google', '/api/google-auth'], async (req, res) => {
  try {
    let { credential, token: bToken, id_token, idToken, googleToken, accessToken, userInfo, email: bodyEmail, name: bodyName, fullName: bodyFullName, picture: bodyPicture, avatar: bodyAvatar } = req.body || {};
    let rawToken = credential || bToken || id_token || idToken || googleToken || accessToken || req.query.token;

    if (!rawToken && req.headers['authorization']) {
      rawToken = req.headers['authorization'].replace(/^Bearer\s+/i, '').trim();
    }

    let email = (req.query.email || bodyEmail || '').trim().toLowerCase();
    let name = (bodyName || bodyFullName || req.query.name || '').trim();
    let picture = bodyPicture || bodyAvatar || '';

    // 1. Direct userInfo if passed from auth.js / Google Identity Services
    if (userInfo && userInfo.email) {
      email = userInfo.email.toLowerCase().trim();
      name = name || userInfo.name || email.split('@')[0];
      picture = picture || userInfo.picture || '';
    }

    // 2. Decode Google JWT Credential / ID Token
    if (!email && rawToken && typeof rawToken === 'string' && rawToken.includes('.')) {
      try {
        const parts = rawToken.split('.');
        if (parts.length >= 2) {
          const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
          const payloadJson = Buffer.from(payloadBase64, 'base64').toString('utf-8');
          const payload = JSON.parse(payloadJson);
          if (payload.email) email = payload.email.toLowerCase().trim();
          if (payload.name) name = name || payload.name;
          if (payload.picture) picture = picture || payload.picture;
        }
      } catch (jwtErr) {
        console.warn('JWT Decode notice:', jwtErr.message);
      }
    }

    // 3. Fallback: Verify Google access_token via Google UserInfo API
    if (!email && rawToken && typeof rawToken === 'string' && rawToken.startsWith('ya29.')) {
      try {
        const gRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${rawToken}` }
        });
        if (gRes.ok) {
          const gData = await gRes.json();
          if (gData.email) email = gData.email.toLowerCase().trim();
          if (gData.name) name = name || gData.name;
          if (gData.picture) picture = picture || gData.picture;
        }
      } catch (fetchErr) {
        console.warn('Google API verification fallback notice:', fetchErr.message);
      }
    }

    // If still no email from body, userInfo, or token
    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Google Sign-In failed: No verified Google email could be found in the request.'
      });
    }

    const assignedRole = getRoleForEmail(email);
    let user = null;

    if (isMongoConnected) {
      user = await User.findOne({ email });
      if (!user) {
        user = await User.create({
          name: name || (email.split('@')[0]),
          email,
          password: await bcrypt.hash(Math.random().toString(36), 10),
          role: assignedRole,
          avatar: picture || '/robot_avatar.svg',
          authProvider: 'google',
          isActive: true
        });
        console.log(`[MongoDB] Google user registered: ${user.email} (Role: ${user.role})`);
      } else {
        if (assignedRole === 'admin' && user.role !== 'admin') {
          user.role = 'admin';
          await user.save();
        } else if (assignedRole === 'moderator' && user.role !== 'moderator') {
          user.role = 'moderator';
          await user.save();
        }
      }
    }

    const finalRole = user ? user.role : assignedRole;
    const finalName = user ? user.name : (name || email.split('@')[0]);
    const finalAvatar = user?.avatar || picture || '/robot_avatar.svg';

    const token = generateGoogleJwtToken({
      _id: user?._id,
      email,
      name: finalName,
      role: finalRole,
      avatar: finalAvatar
    });

    console.log(`[Google Auth] Authenticated: ${email} (Role: ${finalRole.toUpperCase()})`);

    return res.json({
      success: true,
      message: 'Google Authentication Successful!',
      token,
      user: {
        _id: user?._id || '109845729104859201948',
        name: finalName,
        fullName: finalName,
        email,
        role: finalRole,
        avatar: finalAvatar
      }
    });
  } catch (err) {
    console.error('Google Auth Error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/auth/users & /api/users
app.get(['/api/auth/users', '/api/users'], async (req, res) => {
  try {
    if (!isMongoConnected) return res.json({ success: true, count: 0, users: [] });
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    return res.json({ success: true, count: users.length, users });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Legacy Login / Signup for Postman
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) return res.status(400).json({ success: false, error: "Email is required." });

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(401).json({ success: false, error: "No account found for this email." });
    }

    const token = generateGoogleJwtToken(user);
    return res.json({
      success: true,
      message: "Login successful!",
      token,
      user: {
        _id: user._id,
        name: user.name,
        fullName: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/auth/signup', async (req, res) => {
  try {
    const { fullName, name, email } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (fullName || name || cleanEmail.split('@')[0]).trim();

    if (!cleanEmail) return res.status(400).json({ success: false, error: "Email is required." });

    let user = await User.findOne({ email: cleanEmail });
    if (!user) {
      const assignedRole = getRoleForEmail(cleanEmail);
      user = await User.create({
        name: cleanName,
        email: cleanEmail,
        password: await bcrypt.hash("AnimeLoot@2026", 10),
        role: assignedRole,
        avatar: '/robot_avatar.svg',
        authProvider: 'google',
        isActive: true
      });
    }

    const token = generateGoogleJwtToken(user);
    return res.json({
      success: true,
      message: "Registration successful!",
      token,
      user: {
        _id: user._id,
        name: user.name,
        fullName: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Toggle user status / role
app.put(['/api/auth/users/:id/status', '/api/users/:id/status'], async (req, res) => {
  try {
    const { isActive } = req.body;
    const updated = await User.findByIdAndUpdate(req.params.id, { isActive }, { new: true });
    return res.json({ success: true, user: updated });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.put(['/api/auth/users/:id/role', '/api/users/:id/role'], async (req, res) => {
  try {
    const role = (req.body.role || req.body.newRole || '').toLowerCase().trim();
    if (!role || !['user', 'moderator', 'admin'].includes(role)) {
      return res.status(400).json({ success: false, error: 'Valid role is required (user, moderator, admin).' });
    }
    const updated = await User.findByIdAndUpdate(req.params.id, { role }, { new: true });
    console.log(`[User Role Update] User ${req.params.id} role updated to: ${role}`);
    return res.json({ success: true, user: updated });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.delete(['/api/auth/users/:id', '/api/users/:id'], async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'User deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// 7. User Profile & Real Stats API (Supports lookup by email, name/user, or ID)
// ==========================================
app.get('/api/users/profile', async (req, res) => {
  try {
    const email = (req.query.email || '').trim().toLowerCase();
    const nameParam = (req.query.name || req.query.user || req.query.username || req.query.trader || '').trim();
    const userId = (req.query.userId || req.query.id || '').trim();

    if (!email && !nameParam && !userId) {
      return res.status(400).json({ success: false, error: "Email or username query parameter is required." });
    }

    let user = null;
    let targetEmail = email;
    let targetName = nameParam;
    let targetAvatar = '';

    if (isMongoConnected) {
      if (email) {
        user = await User.findOne({ email });
      }
      if (!user && nameParam) {
        const escapedName = nameParam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        user = await User.findOne({ name: new RegExp('^' + escapedName + '$', 'i') });
      }
      if (!user && userId && mongoose.Types.ObjectId.isValid(userId)) {
        user = await User.findById(userId);
      }

      // If user document not found in User collection, try finding a trade posted by them to get email & avatar
      if (!user && nameParam) {
        const escapedName = nameParam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const sampleTrade = await Trade.findOne({ creatorName: new RegExp('^' + escapedName + '$', 'i') });
        if (sampleTrade) {
          if (sampleTrade.creatorEmail && !targetEmail) targetEmail = sampleTrade.creatorEmail.toLowerCase();
          if (sampleTrade.creatorAvatar && !targetAvatar) targetAvatar = sampleTrade.creatorAvatar;
          if (sampleTrade.creatorName && !targetName) targetName = sampleTrade.creatorName;
        }
      }
    }

    if (user) {
      targetEmail = user.email ? user.email.toLowerCase() : targetEmail;
      targetName = user.name || user.fullName || targetName;
      targetAvatar = user.avatar || targetAvatar;
    }

    let totalTrades = 0;
    let activeTrades = 0;
    let totalItems = 0;
    let approvedItems = 0;

    if (isMongoConnected) {
      const tradeConditions = [];
      if (targetEmail) {
        tradeConditions.push({ creatorEmail: targetEmail });
      }
      if (targetName) {
        const escaped = targetName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        tradeConditions.push({ creatorName: new RegExp('^' + escaped + '$', 'i') });
      }

      if (tradeConditions.length > 0) {
        const tradeFilter = tradeConditions.length === 1 ? tradeConditions[0] : { $or: tradeConditions };
        totalTrades = await Trade.countDocuments(tradeFilter);
        activeTrades = await Trade.countDocuments({ ...tradeFilter, status: 'active' });
      }

      if (targetEmail) {
        totalItems = await Item.countDocuments({ submittedByEmail: targetEmail });
        approvedItems = await Item.countDocuments({ submittedByEmail: targetEmail, status: 'approved' });
      }
    }

    const assignedRole = user ? user.role : (targetEmail ? getRoleForEmail(targetEmail) : 'user');

    return res.json({
      success: true,
      user: {
        name: targetName || (targetEmail ? targetEmail.split('@')[0] : 'Community Trader'),
        email: targetEmail || '',
        role: assignedRole,
        avatar: targetAvatar || user?.avatar || '/robot_avatar.svg',
        authProvider: user?.authProvider || 'google'
      },
      stats: {
        totalTrades,
        activeTrades,
        totalItems,
        approvedItems,
        accountStatus: user ? (user.isActive ? 'ACTIVE' : 'SUSPENDED') : 'ACTIVE'
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// 8. Items API Endpoints
// ==========================================
// GET /api/items -> Filtered by category, status, search
app.get('/api/items', async (req, res) => {
  try {
    if (!isMongoConnected) return res.json({ success: true, count: 0, items: [] });

    const { email, role } = extractUserFromRequest(req);
    const isStaff = role === 'moderator' || role === 'admin';

    // If moderator/admin or if explicitly requested 'all', show all items (approved, pending, rejected)
    let statusParam = req.query.status;
    if (!statusParam) {
      statusParam = isStaff ? 'all' : 'approved';
    }

    const category = req.query.category;
    const search = req.query.search;
    const submittedBy = (req.query.submittedBy || '').trim().toLowerCase();

    const query = {};
    if (statusParam !== 'all') {
      query.status = statusParam;
    }
    if (category && category !== 'All') {
      query.category = new RegExp(`^${category}`, 'i');
    }
    if (search) {
      query.name = new RegExp(search, 'i');
    }
    if (submittedBy) {
      query.submittedByEmail = submittedBy;
    }

    const items = await Item.find(query).sort({ createdAt: -1 });
    return res.json({
      success: true,
      role: role || 'guest',
      requesterEmail: email || 'none',
      statusFilter: statusParam,
      count: items.length,
      items
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/items/pending -> Admin & Mod pending items
app.get('/api/items/pending', async (req, res) => {
  try {
    if (!isMongoConnected) return res.json({ success: true, count: 0, items: [] });
    const pendingItems = await Item.find({ status: 'pending' }).sort({ createdAt: -1 });
    return res.json({ success: true, count: pendingItems.length, items: pendingItems });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/items -> Create item
app.post('/api/items', async (req, res) => {
  try {
    const { name, image, value, category, rarity, demand, submittedByEmail, createdBy } = req.body;
    if (!name || value === undefined) {
      return res.status(400).json({ success: false, error: "Item name and value are required." });
    }

    const { email, role } = extractUserFromRequest(req);
    const creatorEmail = submittedByEmail || email || 'community@example.com';
    const isStaff = role === 'admin' || role === 'moderator';

    let finalImageUrl = image;
    if (image && (image.startsWith('data:') || !image.includes('res.cloudinary.com'))) {
      finalImageUrl = await uploadToCloudinary(image);
    }

    const newItem = await Item.create({
      name: name.trim(),
      image: finalImageUrl || 'weapon_void_greatsword.png',
      value: Number(value) || 0,
      category: category || 'Weapon',
      rarity: rarity || 'Legendary',
      demand: demand || 'High',
      status: req.body.status || 'approved',
      createdBy: createdBy || (isStaff ? 'Admin' : 'Community Trader'),
      submittedByEmail: creatorEmail
    });

    console.log(`[Items] New item created: ${newItem.name} (Status: ${newItem.status})`);
    return res.status(201).json({
      success: true,
      message: isStaff ? 'Item created and published!' : 'Item submitted for admin review.',
      item: newItem
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Approve Item (accepts PUT, POST, GET for Postman ease)
app.all('/api/items/:id/approve', async (req, res) => {
  try {
    const item = await Item.findByIdAndUpdate(req.params.id, { status: 'approved' }, { new: true });
    if (!item) return res.status(404).json({ success: false, error: 'Item not found' });
    console.log(`[Items] Approved item: ${item.name}`);
    return res.json({ success: true, message: `Item "${item.name}" approved!`, item });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Reject Item
app.all('/api/items/:id/reject', async (req, res) => {
  try {
    const item = await Item.findByIdAndUpdate(req.params.id, { status: 'rejected' }, { new: true });
    if (!item) return res.status(404).json({ success: false, error: 'Item not found' });
    return res.json({ success: true, message: `Item "${item.name}" rejected.`, item });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Delete Item
app.delete('/api/items/:id', async (req, res) => {
  try {
    await Item.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'Item deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Single Item by Slug or ID
app.get('/api/items/:slugOrId', async (req, res) => {
  try {
    const param = req.params.slugOrId;
    let item = null;

    if (mongoose.Types.ObjectId.isValid(param)) {
      item = await Item.findById(param);
    }
    if (!item) {
      // Find by slugified name
      const all = await Item.find({ status: 'approved' });
      item = all.find(i => i.name.toLowerCase().replace(/[\s\W-]+/g, '-') === param.toLowerCase());
    }

    if (!item) return res.status(404).json({ success: false, error: 'Item not found' });
    return res.json({ success: true, item });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Buy item simulation
app.post('/api/items/buy', (req, res) => {
  res.json({ success: true, message: 'Item added to your inventory!' });
});

// ==========================================
// 8.5. Top Traders Leaderboard API
// ==========================================
// GET /api/traders/top -> Ranked by total trades posted (Most active traders on top)
app.get('/api/traders/top', async (req, res) => {
  try {
    if (!isMongoConnected) return res.json({ success: true, count: 0, traders: [] });
    const limit = parseInt(req.query.limit, 10) || 10;

    const traderStats = await Trade.aggregate([
      {
        $group: {
          _id: { $toLower: "$creatorEmail" },
          tradeCount: { $sum: 1 },
          activeTrades: {
            $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] }
          },
          latestTradeAt: { $max: "$createdAt" },
          creatorName: { $first: "$creatorName" },
          creatorAvatar: { $first: "$creatorAvatar" },
          creatorRole: { $first: "$creatorRole" }
        }
      },
      { $sort: { tradeCount: -1, latestTradeAt: -1 } },
      { $limit: limit }
    ]);

    const emails = traderStats.map(t => t._id);
    const users = await User.find({ email: { $in: emails } }).select('email name role avatar');
    const userMap = new Map();
    users.forEach(u => userMap.set((u.email || '').toLowerCase(), u));

    const rankedTraders = traderStats.map((t, idx) => {
      const u = userMap.get(t._id);
      const email = t._id;
      const name = u?.name || t.creatorName || (email.split('@')[0]);
      let role = u?.role || t.creatorRole || 'user';
      if (email === ADMIN_EMAIL.toLowerCase()) role = 'admin';
      if (email === MODERATOR_EMAIL.toLowerCase()) role = 'moderator';
      const avatar = u?.avatar || t.creatorAvatar || '/robot_avatar.svg';

      return {
        rank: idx + 1,
        name,
        email,
        role,
        avatar,
        tradeCount: t.tradeCount,
        activeTrades: t.activeTrades,
        latestTradeAt: t.latestTradeAt
      };
    });

    return res.json({ success: true, count: rankedTraders.length, traders: rankedTraders });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// 9. Trades API Endpoints (Blox Trading System)
// ==========================================
// GET /api/trades (Supports filtering by status, email, and/or user/name)
app.get('/api/trades', async (req, res) => {
  try {
    if (!isMongoConnected) return res.json({ success: true, count: 0, trades: [] });

    const status = req.query.status || 'active';
    const email = (req.query.email || '').trim().toLowerCase();
    const userParam = (req.query.user || req.query.name || req.query.username || req.query.trader || '').trim();
    const idParam = (req.query.id || req.query.tradeId || req.query.trade || '').trim();
    const limit = parseInt(req.query.limit, 10) || 0;

    const query = {};
    if (status !== 'all') query.status = status;

    if (idParam) {
      const isObjectId = /^[0-9a-fA-F]{24}$/.test(idParam);
      query.$or = [
        { tradeId: idParam },
        ...(isObjectId ? [{ _id: idParam }] : [])
      ];
    } else if (email && userParam) {
      const escaped = userParam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { creatorEmail: email },
        { creatorName: new RegExp('^' + escaped + '$', 'i') }
      ];
    } else if (email) {
      query.creatorEmail = email;
    } else if (userParam) {
      const escaped = userParam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.creatorName = new RegExp('^' + escaped + '$', 'i');
    }

    let tradeQuery = Trade.find(query).sort({ createdAt: -1 });
    if (limit > 0) tradeQuery = tradeQuery.limit(limit);

    const trades = await tradeQuery.exec();
    return res.json({ success: true, count: trades.length, trades });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/trades -> Create Trade Offer
app.post('/api/trades', async (req, res) => {
  try {
    const { giveItems = [], wantItems = [], note = '' } = req.body;
    const { email, role } = extractUserFromRequest(req);
    const creatorEmail = email || 'bloxlux04@gmail.com';

    let user = await User.findOne({ email: creatorEmail });
    const creatorName = user?.name || 'Wolf X';

    const giveTotal = giveItems.reduce((acc, curr) => acc + (Number(curr.value) || 0), 0);
    const wantTotal = wantItems.reduce((acc, curr) => acc + (Number(curr.value) || 0), 0);
    const diff = wantTotal - giveTotal;

    let tradeVerdict = 'FAIR';
    if (giveTotal > 0 && wantTotal > 0) {
      if (diff > (giveTotal * 0.1)) tradeVerdict = 'WIN';
      else if (diff < -(giveTotal * 0.1)) tradeVerdict = 'LOSS';
    }

    const tradeId = `TRD-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const newTrade = await Trade.create({
      tradeId,
      userId: user?._id,
      creatorName,
      creatorEmail,
      creatorRole: role,
      creatorAvatar: user?.avatar || '/robot_avatar.svg',
      giveItems,
      wantItems,
      giveTotalValue: giveTotal,
      wantTotalValue: wantTotal,
      valueDiff: diff,
      tradeVerdict,
      note,
      status: 'active'
    });

    console.log(`[Trades] New trade created: ${tradeId} by ${creatorEmail}`);

    // Broadcast to live WebSocket clients
    broadcastTrade({
      type: 'NEW_TRADE',
      trade: newTrade
    });

    return res.status(201).json({
      success: true,
      message: 'Trade offer published to the live trading floor!',
      trade: newTrade
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Accept Trade
app.all('/api/trades/:id/accept', async (req, res) => {
  try {
    const trade = await Trade.findOneAndUpdate(
      { $or: [{ tradeId: req.params.id }, ...(mongoose.Types.ObjectId.isValid(req.params.id) ? [{ _id: req.params.id }] : [])] },
      { status: 'completed' },
      { new: true }
    );
    if (!trade) return res.status(404).json({ success: false, error: 'Trade not found' });

    broadcastTrade({ type: 'TRADE_ACCEPTED', tradeId: trade.tradeId });
    return res.json({ success: true, message: 'Trade accepted successfully!', trade });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Delete / Cancel Trade
app.delete('/api/trades/:id', async (req, res) => {
  try {
    const trade = await Trade.findOneAndDelete({
      $or: [{ tradeId: req.params.id }, ...(mongoose.Types.ObjectId.isValid(req.params.id) ? [{ _id: req.params.id }] : [])]
    });
    if (!trade) return res.status(404).json({ success: false, error: 'Trade not found' });

    broadcastTrade({ type: 'DELETE_TRADE', tradeId: trade.tradeId });
    return res.json({ success: true, message: 'Trade cancelled and removed.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// 10. Direct Cloudinary Upload Endpoint
// ==========================================
app.post('/api/upload', async (req, res) => {
  try {
    const { image } = req.body;
    if (!image) return res.status(400).json({ success: false, error: 'No image provided.' });
    const imageUrl = await uploadToCloudinary(image);
    return res.json({ success: true, imageUrl });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// 11. WebSocket Server for Live Real-Time Trades
// ==========================================
const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  console.log(`🔌 [WebSocket] Client connected to Live Trade Floor (Total active: ${wss.clients.size})`);

  ws.send(JSON.stringify({
    type: 'INIT',
    message: 'Connected to Anime Loot Hub Live Trading Socket',
    clientsCount: wss.clients.size
  }));

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());
      if (data.type === 'PING') ws.send(JSON.stringify({ type: 'PONG' }));
    } catch (e) {}
  });

  ws.on('close', () => {
    console.log(`🔌 [WebSocket] Client disconnected (Remaining: ${wss.clients.size})`);
  });
});

function broadcastTrade(payload) {
  if (!wss) return;
  const data = JSON.stringify(payload);
  let count = 0;
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
      count++;
    }
  });
  console.log(`📡 [WebSocket Broadcast] "${payload.type}" broadcasted to ${count} traders.`);
}

// ==========================================
// 12. Static Assets & Page Routing
// ==========================================
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(__dirname));

// HTML Page Router & Fallback
app.use((req, res, next) => {
  if (req.method !== 'GET') return next();
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ success: false, error: 'API route not found' });
  }
  if (req.path.startsWith('/dashboard') || req.path.startsWith('/admin')) {
    return res.sendFile(path.join(__dirname, 'admin.html'));
  }
  if (req.path.startsWith('/trade')) {
    return res.sendFile(path.join(__dirname, 'trade.html'));
  }
  if (req.path.startsWith('/profile') || req.path.startsWith('/user')) {
    return res.sendFile(path.join(__dirname, 'profile.html'));
  }
  if (req.path.startsWith('/login')) {
    return res.sendFile(path.join(__dirname, 'login.html'));
  }
  if (req.path.startsWith('/signup')) {
    return res.sendFile(path.join(__dirname, 'signup.html'));
  }
  if (req.path === '/items' || req.path.startsWith('/items/') || req.path.startsWith('/loot-items') || req.path.startsWith('/catalog')) {
    return res.sendFile(path.join(__dirname, 'items.html'));
  }
  if (req.path.startsWith('/item/') || req.path === '/item') {
    return res.sendFile(path.join(__dirname, 'item.html'));
  }
  return res.sendFile(path.join(__dirname, 'index.html'));
});

// ==========================================
// 13. Start Express Server
// ==========================================
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n⚔️ ==========================================`);
  console.log(`   ANIME LOOT HUB - FULL MERN STACK ACTIVE ⚡`);
  console.log(`   ==========================================`);
  console.log(`   > Web URL:          http://localhost:${PORT}/`);
  console.log(`   > Trade Floor:      http://localhost:${PORT}/trade`);
  console.log(`   > Database:         MongoDB (${MONGO_URI})`);
  console.log(`   > Live WebSocket:   ws://localhost:${PORT}/`);
  console.log(`   > Admin Email (ENV):     ${process.env.ADMIN_EMAIL || 'scripts464@gmail.com'}`);
  console.log(`   > Moderator Email (ENV): ${process.env.MODERATOR_EMAIL || 'ahmiimod@gmail.com'}`);
  console.log(`   > Check Profile API:     http://localhost:${PORT}/api/users/profile?email=bloxlux04@gmail.com`);
  console.log(`   ==========================================\n`);
});
