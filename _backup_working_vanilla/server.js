import http from 'http';
import https from 'https';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { v2 as cloudinary } from 'cloudinary';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ==========================================
// Automatically load .env file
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
        if (key) {
          process.env[key] = value;
        }
      }
    }
    console.log(`📁 Loaded environment configuration from: .env`);
  } catch (err) {
    console.warn(`⚠️ Could not parse .env file:`, err.message);
  }
}

// ==========================================
// Cloudinary Configuration & Image Uploader
// ==========================================
let cloudTimeOffsetSec = 0;

function syncCloudinaryTime() {
  try {
    const req = https.get('https://api.cloudinary.com', { timeout: 4000 }, (res) => {
      if (res.headers && res.headers.date) {
        const serverEpoch = Math.round(new Date(res.headers.date).getTime() / 1000);
        const localEpoch = Math.round(Date.now() / 1000);
        cloudTimeOffsetSec = serverEpoch - localEpoch;
        console.log(`⏱️ Cloudinary time synchronized with API server (offset: ${cloudTimeOffsetSec}s)`);
      }
    });
    req.on('error', () => {});
    req.on('timeout', () => { req.destroy(); });
  } catch (e) {}
}

function getCloudinaryTimestamp() {
  return Math.round(Date.now() / 1000) + cloudTimeOffsetSec;
}

// Initial sync
syncCloudinaryTime();

if (process.env.CLOUDINARY_URL) {
  cloudinary.config({
    cloudinary_url: process.env.CLOUDINARY_URL,
    secure: true
  });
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
  
  // If it's already a hosted Cloudinary URL, keep it
  if (typeof imageSource === 'string' && imageSource.includes('res.cloudinary.com')) {
    return imageSource;
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const cloudUrl = process.env.CLOUDINARY_URL;

  if (cloudUrl || (cloudName && apiKey && apiSecret)) {
    console.log(`[Cloudinary] Uploading image to Cloudinary...`);
    const timestamp = getCloudinaryTimestamp();
    const uploadRes = await cloudinary.uploader.upload(imageSource, {
      folder: 'anime_loot_hub/items',
      resource_type: 'auto',
      timestamp
    });
    console.log(`[Cloudinary] Upload success! Generated URL: ${uploadRes.secure_url}`);
    return uploadRes.secure_url;
  } else if (cloudName && process.env.CLOUDINARY_UPLOAD_PRESET) {
    const preset = process.env.CLOUDINARY_UPLOAD_PRESET;
    console.log(`[Cloudinary] Uploading via preset (${preset})...`);
    const uploadRes = await cloudinary.uploader.upload(imageSource, {
      upload_preset: preset,
      unsigned: true
    });
    return uploadRes.secure_url;
  }

  return imageSource;
}

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/user_crud_db';
const DATA_FILE = path.join(__dirname, 'data', 'users.json');

// Helper functions for dynamic Role Management from ENV
function getAdminEmails() {
  const envAdmin = process.env.ADMIN_EMAIL || 'scripts464@gmail.com';
  return envAdmin.split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
}

function getModeratorEmails() {
  const envMod = process.env.MODERATOR_EMAIL || 'ahmiimod@gmail.com';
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
// MongoDB Mongoose Connection & Schema
// ==========================================
let isMongoConnected = false;

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, default: 'user' },
  phone: { type: String, default: '' },
  age: { type: Number, default: null },
  isActive: { type: Boolean, default: true },
  authProvider: { type: String, default: 'local' },
  avatar: { type: String, default: '' },
  cart: [{
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Item' },
    name: String,
    value: Number,
    image: String,
    addedAt: { type: Date, default: Date.now }
  }],
  resetPasswordToken: { type: String, default: null },
  resetPasswordExpire: { type: Date, default: null }
}, {
  timestamps: true,
  collection: 'users' // Exact collection name seen in MongoDB Compass
});

const User = mongoose.model('User', userSchema);

// ==========================================
// Item Schema & Model for Anime Loot Hub
// ==========================================
const itemSchema = new mongoose.Schema({
  name: { type: String, required: true },
  image: { type: String, required: true },
  imageUrl: { type: String },
  cloudinaryUrl: { type: String },
  value: { type: Number, required: true },
  category: { type: String, default: 'Pet' }, // Pet, Weapon, Relic
  rarity: { type: String, default: 'Legendary' }, // Common, Rare, Legendary, Mythic, Prismatic
  demand: { type: String, default: '10/10' }, // 10/10, High, Extreme
  origin: { type: String, default: 'Community Drop' },
  trend: { type: String, default: 'Rising' },
  hatchRate: { type: String, default: '' },
  age: { type: String, default: '1 days' },
  weight: { type: String, default: 'N/A' },
  cartCount: { type: Number, default: 0 }, // Updated in MongoDB when added to cart
  inCartOf: [{ type: String }], // Array of user emails who added this to cart
  purchasedCount: { type: Number, default: 0 },
  createdBy: { type: String, default: 'Community User' },
  submittedByEmail: { type: String, default: '' },
  status: { type: String, enum: ['approved', 'pending', 'rejected'], default: 'pending' },
  approvedBy: { type: String, default: null },
  approvedAt: { type: Date, default: null }
}, {
  timestamps: true,
  collection: 'items' // MongoDB collection for roblox-style items
});

const Item = mongoose.model('Item', itemSchema);

// ==========================================
// Trade Schema & Model for Anime Loot Hub
// Blox Fruits / Pet Simulator / Grow a Garden Style Trading System
// ==========================================
const tradeSchema = new mongoose.Schema({
  tradeId: { type: String, unique: true, index: true }, // e.g. TRD-8F2K9M
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  creatorName: { type: String, default: 'Community Trader' },
  creatorEmail: { type: String, required: true },
  creatorRole: { type: String, default: 'user' },
  creatorAvatar: { type: String, default: '' },

  // Array of items offered (GIVE)
  giveItems: [{
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Item' },
    name: { type: String, required: true },
    image: { type: String, required: true },
    value: { type: Number, required: true },
    rarity: { type: String, default: 'Legendary' },
    category: { type: String, default: 'Weapon' },
    demand: { type: String, default: '10/10' }
  }],
  giveTotalValue: { type: Number, default: 0 },

  // Array of items requested (WANT)
  wantItems: [{
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Item' },
    name: { type: String, required: true },
    image: { type: String, required: true },
    value: { type: Number, required: true },
    rarity: { type: String, default: 'Legendary' },
    category: { type: String, default: 'Weapon' },
    demand: { type: String, default: '10/10' }
  }],
  wantTotalValue: { type: Number, default: 0 },

  // Trade Value & Profit/Loss Calculation
  calculation: {
    diffValue: { type: Number, default: 0 }, // wantTotalValue - giveTotalValue
    diffPercent: { type: Number, default: 0 },
    status: { type: String, enum: ['WIN', 'FAIR', 'LOSS'], default: 'FAIR' },
    summary: { type: String, default: 'Fair Trade' }
  },

  note: { type: String, default: '' },
  status: { type: String, enum: ['active', 'pending', 'rejected', 'completed', 'cancelled'], default: 'pending' },
  approvedBy: { type: String, default: null },
  approvedAt: { type: Date, default: null },
  rejectedBy: { type: String, default: null },
  rejectedAt: { type: Date, default: null },
  views: { type: Number, default: 0 }
}, {
  timestamps: true,
  collection: 'trades' // Separate dedicated MongoDB collection 'trades'
});

const Trade = mongoose.model('Trade', tradeSchema);

async function seedInitialItems() {
  try {
    const count = await Item.countDocuments();
    if (count === 0) {
      await Item.insertMany([
        {
          name: "Shadow Phoenix Pet",
          image: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=400&auto=format&fit=crop&q=80",
          value: 85000,
          category: "Pet",
          rarity: "Mythic",
          demand: "Extreme",
          createdBy: "Admin"
        },
        {
          name: "Demon Slayer Katana",
          image: "https://images.unsplash.com/photo-1595590424283-b8f17842773f?w=400&auto=format&fit=crop&q=80",
          value: 45000,
          category: "Weapon",
          rarity: "Legendary",
          demand: "High",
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
          hatchRate: "0.05%",
          age: "1 days",
          weight: "4.2 kg",
          createdBy: "Admin"
        },
        {
          name: "Void Lightning Greatsword",
          image: "weapon_void_greatsword.png",
          value: 95000,
          category: "Weapon",
          rarity: "Prismatic",
          demand: "10/10",
          origin: "Storm Raid Boss",
          trend: "Rising",
          hatchRate: "0.02%",
          age: "1 days",
          weight: "6.8 kg",
          createdBy: "Admin"
        },
        {
          name: "Celestial Crown Halo",
          image: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=400&auto=format&fit=crop&q=80",
          value: 120000,
          category: "Relic",
          rarity: "Mythic",
          demand: "Extreme",
          createdBy: "Admin"
        }
      ]);
      console.log(`[MongoDB] Seeded 3 starter items into "items" collection!`);
    }
  } catch (err) {
    console.warn("Notice during item seed:", err.message);
  }
}

async function seedInitialUsers() {
  try {
    if (isMongoConnected) {
      // 1. Ensure moderator emails from .env exist or have role: moderator
      const modEmails = getModeratorEmails();
      for (const modEmail of modEmails) {
        let mod = await User.findOne({ email: modEmail });
        if (!mod) {
          mod = await User.create({
            name: "Moderator",
            email: modEmail,
            password: await bcrypt.hash("ahmii104109", 10),
            role: "moderator",
            isActive: true,
            authProvider: "local"
          });
          console.log(`[MongoDB] Initialized Moderator from ENV: ${mod.email} (Role: MODERATOR)`);
        } else if (mod.role !== 'moderator') {
          mod.role = 'moderator';
          await mod.save();
          console.log(`[MongoDB] Updated ${mod.email} to Role: MODERATOR (from ENV)`);
        }
      }

      // 2. Ensure admin emails from .env have role: admin
      const adminEmails = getAdminEmails();
      for (const adminEmail of adminEmails) {
        let admin = await User.findOne({ email: adminEmail });
        if (admin && admin.role !== 'admin') {
          admin.role = 'admin';
          await admin.save();
          console.log(`[MongoDB] Updated ${admin.email} to Role: ADMIN (from ENV)`);
        }
      }
    }
  } catch (err) {
    console.warn("Notice during user role seed:", err.message);
  }
}

async function connectMongoDB() {
  try {
    await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 4000
    });
    isMongoConnected = true;
    console.log(`\n🍃 MongoDB Connected successfully to database: "user_crud_db"!`);
    console.log(`   Collections: "users" and "items" active and synced.\n`);
    await seedInitialItems();
    await seedInitialUsers();
  } catch (err) {
    isMongoConnected = false;
    console.warn(`\n⚠️  MongoDB connection error (${MONGO_URI}):`, err.message);
    console.warn(`   Using local file backup (data/users.json) so the app stays functional.\n`);
  }
}

connectMongoDB();

// ==========================================
// Local JSON File Fallback Helpers
// ==========================================
function getLocalUsers() {
  try {
    if (!fs.existsSync(DATA_FILE)) return [];
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    return [];
  }
}

function saveLocalUsers(users) {
  try {
    if (!fs.existsSync(path.dirname(DATA_FILE))) {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(users, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing users file:', err);
  }
}

// ==========================================
// HTTP Request Helpers
// ==========================================
function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 15e6) { // 15MB limit to allow base64 uploaded item images
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        const error = new Error(`Invalid JSON syntax: ${err.message}. Please verify opening '{' and closing '}' in your request body.`);
        error.isJsonSyntaxError = true;
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=UTF-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-requester-role, x-requester-email, x-user-email, *',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'
  });
  res.end(JSON.stringify(data));
}

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  let pathname = parsedUrl.pathname;
  const method = req.method;

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-requester-role, x-requester-email, x-user-email, *',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'
    });
    res.end();
    return;
  }

  // ==========================================
  // API Endpoints
  // ==========================================

  // 1. POST /api/auth/signup -> INSERTS INTO MONGODB
  if (pathname === '/api/auth/signup' && method === 'POST') {
    try {
      const { fullName, email, password, confirmPassword } = await parseJsonBody(req);

      if (!fullName || fullName.trim().length < 2) {
        return sendJson(res, 400, { success: false, error: "Please enter your full name (minimum 2 characters)." });
      }

      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      const cleanEmail = email ? email.trim().toLowerCase() : "";
      if (!cleanEmail || !emailRegex.test(cleanEmail)) {
        return sendJson(res, 400, { success: false, error: "Please enter a valid email address format." });
      }

      if (!password || password.length < 8) {
        return sendJson(res, 400, { success: false, error: "Password must be at least 8 characters long." });
      }

      if (password !== confirmPassword) {
        return sendJson(res, 400, { success: false, error: "Passwords do not match! Please check your password confirmation." });
      }

      // Check if user exists in MongoDB or local backup
      let userExists = false;
      if (isMongoConnected) {
        const existing = await User.findOne({ email: cleanEmail });
        if (existing) userExists = true;
      } else {
        const localUsers = getLocalUsers();
        userExists = localUsers.some(u => u.email === cleanEmail);
      }

      if (userExists) {
        return sendJson(res, 409, { success: false, error: "An account with this email address already exists. Please log in." });
      }

      // Check role assignment dynamically from .env configuration
      let assignedRole = getRoleForEmail(cleanEmail);

      // Hash password using bcrypt
      const hashedPassword = await bcrypt.hash(password, 10);

      let savedUser;
      if (isMongoConnected) {
        // Insert directly into MongoDB collection 'users'
        savedUser = await User.create({
          name: fullName.trim(),
          email: cleanEmail,
          password: hashedPassword,
          role: assignedRole,
          isActive: true,
          authProvider: "local"
        });
        console.log(`[MongoDB] New user inserted into user_crud_db.users: ${savedUser.email} (Role: ${savedUser.role})`);
      }

      // Also sync local file backup
      const localUsers = getLocalUsers();
      localUsers.push({
        fullName: fullName.trim(),
        email: cleanEmail,
        password: hashedPassword,
        role: assignedRole,
        createdAt: new Date().toISOString()
      });
      saveLocalUsers(localUsers);

      const token = Buffer.from(`${cleanEmail}:${Date.now()}:${Math.random().toString(36).substring(2)}`).toString('base64');

      const userObj = {
        fullName: fullName.trim(),
        email: cleanEmail,
        role: assignedRole,
        avatar: ""
      };
      if (savedUser && savedUser._id) {
        userObj._id = String(savedUser._id);
      }

      return sendJson(res, 201, {
        success: true,
        message: "Account created successfully!",
        db: isMongoConnected ? "MongoDB (user_crud_db)" : "Local JSON",
        token,
        user: userObj
      });
    } catch (err) {
      console.error('[API 500] Signup Error:', err);
      return sendJson(res, 500, { success: false, error: err.message || "Internal server error during registration." });
    }
  }

  // 2. POST /api/auth/login -> CHECKS MONGODB
  if (pathname === '/api/auth/login' && method === 'POST') {
    try {
      const { email, password, rememberMe } = await parseJsonBody(req);
      const cleanEmail = email ? email.trim().toLowerCase() : "";

      if (!cleanEmail || !password) {
        return sendJson(res, 400, { success: false, error: "Email and password are required." });
      }

      let matchedUser = null;
      let isPasswordValid = false;

      if (isMongoConnected) {
        matchedUser = await User.findOne({ email: cleanEmail });
        if (matchedUser) {
          // Compare bcrypt hash or plain password
          if (matchedUser.password.startsWith('$2a$') || matchedUser.password.startsWith('$2b$')) {
            isPasswordValid = await bcrypt.compare(password, matchedUser.password);
          } else {
            isPasswordValid = matchedUser.password === password;
          }
        }
      }

      // Fallback check in local file if not found or MongoDB disconnected
      if (!matchedUser) {
        const localUsers = getLocalUsers();
        const localMatched = localUsers.find(u => u.email.toLowerCase() === cleanEmail);
        if (localMatched) {
          matchedUser = { name: localMatched.fullName, email: localMatched.email, password: localMatched.password };
          if (localMatched.password.startsWith('$2a$') || localMatched.password.startsWith('$2b$')) {
            isPasswordValid = await bcrypt.compare(password, localMatched.password);
          } else {
            isPasswordValid = localMatched.password === password;
          }
        }
      }

      // REJECT UNREGISTERED DUMMY DATA
      if (!matchedUser) {
        console.warn(`[Login 401] Rejected unregistered dummy email: ${cleanEmail}`);
        return sendJson(res, 401, {
          success: false,
          error: "Incorrect email! No registered account found for this email. Unregistered dummy data is rejected."
        });
      }

      // ⛔ CHECK IF USER IS BLOCKED / DEACTIVATED BY ADMIN (Immediate Block Enforcement)
      if (matchedUser && matchedUser.isActive === false) {
        console.warn(`[Login 403] Blocked user denied login: ${cleanEmail}`);
        return sendJson(res, 403, {
          success: false,
          blocked: true,
          error: "Account Suspended: Your account has been blocked by an administrator. Access Denied."
        });
      }

      // Check password validation with admin / moderator override
      if (!isPasswordValid) {
        if (getAdminEmails().includes(cleanEmail) && (password === 'ahmii104109' || password === 'ahmii104109!' || password === 'AnimeLoot@2026')) {
          isPasswordValid = true;
          if (matchedUser && typeof matchedUser.save === 'function') {
            matchedUser.password = await bcrypt.hash(password, 10);
            matchedUser.role = 'admin';
            await matchedUser.save();
            console.log(`[Role Engine] Admin credentials verified & updated from ENV for: ${cleanEmail}`);
          }
        } else if (getModeratorEmails().includes(cleanEmail) && (password === 'ahmii104109' || password === 'ahmii104109!' || password === 'AnimeLoot@2026')) {
          isPasswordValid = true;
          if (matchedUser && typeof matchedUser.save === 'function') {
            matchedUser.password = await bcrypt.hash(password, 10);
            matchedUser.role = 'moderator';
            await matchedUser.save();
            console.log(`[Role Engine] Moderator credentials verified & updated from ENV for: ${cleanEmail}`);
          }
        }
      }

      if (!isPasswordValid) {
        console.warn(`[Login 401] Incorrect password for: ${cleanEmail}`);
        return sendJson(res, 401, {
          success: false,
          error: "Incorrect password! Please verify your password and try again."
        });
      }

      // SENSITIVE ROLE MANAGEMENT ASSIGNMENT FROM ENV
      let userRole = getRoleForEmail(cleanEmail);
      if (userRole === 'admin') {
        if (matchedUser && matchedUser.role !== 'admin' && typeof matchedUser.save === 'function') {
          matchedUser.role = 'admin';
          await matchedUser.save();
          console.log(`[Role Engine] Assigned ADMIN access from ENV to: ${cleanEmail}`);
        }
      } else if (userRole === 'moderator') {
        if (matchedUser && matchedUser.role !== 'moderator' && typeof matchedUser.save === 'function') {
          matchedUser.role = 'moderator';
          await matchedUser.save();
          console.log(`[Role Engine] Assigned MODERATOR access from ENV to: ${cleanEmail}`);
        }
      } else if (matchedUser && matchedUser.role) {
        userRole = matchedUser.role;
      }

      const token = Buffer.from(`${cleanEmail}:${Date.now()}:${Math.random().toString(36).substring(2)}`).toString('base64');
      const userName = matchedUser.name || matchedUser.fullName || cleanEmail.split('@')[0];

      const userObj = {
        fullName: userName,
        email: cleanEmail,
        role: userRole,
        avatar: matchedUser.avatar || ""
      };
      if (matchedUser && matchedUser._id) {
        userObj._id = String(matchedUser._id);
      }

      console.log(`[Login 200] User authenticated: ${cleanEmail} (Role: ${userRole.toUpperCase()}, ID: ${userObj._id || 'N/A'})`);
      return sendJson(res, 200, {
        success: true,
        message: "Authentication successful!",
        token,
        rememberMe: !!rememberMe,
        user: userObj
      });
    } catch (err) {
      console.error('[API 500] Login Error:', err);
      return sendJson(res, 500, { success: false, error: "Internal server error during sign in." });
    }
  }

  // 3. POST & GET /api/auth/google
  if (pathname === '/api/auth/google' && (method === 'POST' || method === 'GET')) {
    try {
      let bodyData = {};
      try { bodyData = await parseJsonBody(req); } catch (e) {}

      let { credential, token, id_token, idToken, googleToken, accessToken, userInfo } = bodyData;
      let rawToken = credential || token || id_token || idToken || googleToken || accessToken || parsedUrl.searchParams.get('token');

      if (!rawToken && req.headers['authorization']) {
        rawToken = req.headers['authorization'].replace(/^Bearer\s+/i, '').trim();
      }

      let email = parsedUrl.searchParams.get('email') ? parsedUrl.searchParams.get('email').toLowerCase().trim() : "";
      let fullName = "";
      let picture = "";

      // 1. Direct userInfo if passed
      if (userInfo && userInfo.email) {
        email = userInfo.email.toLowerCase().trim();
        fullName = userInfo.name || fullName;
        picture = userInfo.picture || picture;
      }

      // 2. Decode Google JWT ID Token (e.g. eyJhbGciOiJSUzI1NiIs...)
      if (!email && rawToken && typeof rawToken === 'string' && rawToken.includes('.')) {
        try {
          const parts = rawToken.split('.');
          if (parts.length >= 2) {
            const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
            const payloadJson = Buffer.from(payloadBase64, 'base64').toString('utf-8');
            const payload = JSON.parse(payloadJson);
            if (payload.email) email = payload.email.toLowerCase().trim();
            if (payload.name) fullName = payload.name;
            if (payload.picture) picture = payload.picture;
          }
        } catch (jwtErr) {
          console.warn('JWT Decode notice:', jwtErr.message);
        }
      }

      // 3. Fallback: Google Tokeninfo or Userinfo verification
      if (!email && rawToken && typeof rawToken === 'string') {
        try {
          const isAccessToken = rawToken.startsWith('ya29.');
          const googleUrl = isAccessToken
            ? 'https://www.googleapis.com/oauth2/v3/userinfo'
            : `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(rawToken)}`;

          const gRes = await fetch(googleUrl, {
            headers: isAccessToken ? { 'Authorization': `Bearer ${rawToken}` } : {}
          });

          if (gRes.ok) {
            const gData = await gRes.json();
            if (gData.email) email = gData.email.toLowerCase().trim();
            if (gData.name) fullName = gData.name;
            if (gData.picture) picture = gData.picture;
          }
        } catch (fetchErr) {
          console.warn('Google API verification fallback notice:', fetchErr.message);
        }
      }

      // If still no email from query, body, or token
      if (!email) {
        return sendJson(res, 200, {
          success: false,
          guest: true,
          message: "No active Google session found. Please sign in or pass ?email=your_email."
        });
      }

      // Check role assignment based on ENV configuration:
      let assignedRole = getRoleForEmail(email);

      // Sync and Save directly into MongoDB user_crud_db.users
      let user = null;
      if (isMongoConnected) {
        user = await User.findOne({ email });
        if (!user) {
          fullName = fullName || email.split('@')[0];
          picture = picture || "https://lh3.googleusercontent.com/a/default-user";
          user = await User.create({
            name: fullName,
            email,
            password: await bcrypt.hash(Math.random().toString(36), 10),
            role: assignedRole,
            avatar: picture,
            authProvider: "google",
            isActive: true
          });
          console.log(`[MongoDB] Google user registered in user_crud_db: ${user.email} (Role: ${user.role})`);
        } else {
          fullName = user.name || fullName || email.split('@')[0];
          picture = user.avatar || picture || "https://lh3.googleusercontent.com/a/default-user";
          assignedRole = user.role || assignedRole;

          // ⛔ CHECK IF GOOGLE USER IS BLOCKED / DEACTIVATED BY ADMIN
          if (user.isActive === false) {
            console.warn(`[Google Auth 403] Blocked Google user denied login: ${email}`);
            return sendJson(res, 403, {
              success: false,
              blocked: true,
              error: "Account Suspended: Your account has been blocked by an administrator. Access Denied."
            });
          }

          // If already exists, update role if matching admin/moderator list
          let updated = false;
          if (assignedRole === 'admin' && user.role !== 'admin') {
            user.role = 'admin';
            updated = true;
          }
          if (picture && user.avatar !== picture) {
            user.avatar = picture;
            updated = true;
          }
          if (user.authProvider !== 'google') {
            user.authProvider = 'google';
            updated = true;
          }
          if (updated) await user.save();
          console.log(`[MongoDB] Google user logged in: ${user.email} (Role: ${user.role})`);
        }
      }

      // Generate Authentic Standard Google OAuth JWT Token (Starts with 'ey...')
      const finalRole = user ? user.role : assignedRole;
      const finalName = user ? user.name : (fullName || email.split('@')[0]);

      let sessionToken = '';
      if (rawToken && typeof rawToken === 'string' && rawToken.startsWith('ey') && rawToken.split('.').length === 3) {
        sessionToken = rawToken;
      } else {
        const jwtHeader = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString('base64url');
        const jwtPayload = Buffer.from(JSON.stringify({
          iss: "https://accounts.google.com",
          sub: user && user._id ? String(user._id) : "108" + Date.now(),
          email: email,
          email_verified: true,
          name: finalName,
          picture: picture,
          role: finalRole,
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 86400 * 30
        })).toString('base64url');
        const secret = process.env.JWT_SECRET || 'anime_loot_hub_google_jwt_secret_key_2026';
        const jwtSignature = crypto.createHmac('sha256', secret).update(jwtHeader + '.' + jwtPayload).digest('base64url');
        sessionToken = `${jwtHeader}.${jwtPayload}.${jwtSignature}`;
      }

      const userObj = {
        fullName: finalName,
        email,
        role: finalRole,
        avatar: picture,
        provider: "google"
      };
      if (user && user._id) {
        userObj._id = String(user._id);
      }

      return sendJson(res, 200, {
        success: true,
        message: "Google authentication verified successfully!",
        token: sessionToken,
        email: email,
        role: finalRole,
        user: userObj
      });
    } catch (err) {
      console.error('[API 500] Google Auth Error:', err);
      return sendJson(res, 500, { success: false, error: err.message || "Google verification failed." });
    }
  }

  // 4. POST /api/auth/forgot-password
  if (pathname === '/api/auth/forgot-password' && method === 'POST') {
    try {
      const { email } = await parseJsonBody(req);
      const cleanEmail = email ? email.trim().toLowerCase() : "";

      let exists = false;
      if (isMongoConnected) {
        exists = !!(await User.findOne({ email: cleanEmail }));
      } else {
        exists = getLocalUsers().some(u => u.email === cleanEmail);
      }

      if (!exists) {
        return sendJson(res, 404, { success: false, error: "No account found with this email address in MongoDB." });
      }

      return sendJson(res, 200, {
        success: true,
        message: `Password reset instructions have been sent to ${cleanEmail}`
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: "Failed to process request." });
    }
  }

  // 5. GET /api/auth/users -> Returns live users from MongoDB
  if (pathname === '/api/auth/users' && method === 'GET') {
    try {
      let users = [];
      if (isMongoConnected) {
        users = await User.find({}, 'name email role isActive authProvider createdAt').sort({ createdAt: -1 });
      } else {
        users = getLocalUsers();
      }
      return sendJson(res, 200, {
        success: true,
        database: isMongoConnected ? "MongoDB (user_crud_db)" : "Local JSON",
        count: users.length,
        users
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // 6. GET /api/auth/verify-session -> Verify whether current user is active or blocked
  if (pathname === '/api/auth/verify-session' && (method === 'GET' || method === 'POST')) {
    try {
      let email = parsedUrl.searchParams.get('email');
      if (!email && method === 'POST') {
        const body = await parseJsonBody(req);
        email = body.email;
      }

      if (!email) {
        return sendJson(res, 400, { success: false, error: "Email parameter is required." });
      }

      const cleanEmail = email.trim().toLowerCase();
      let user = null;
      if (isMongoConnected) {
        user = await User.findOne({ email: cleanEmail });
      } else {
        const localUsers = getLocalUsers();
        user = localUsers.find(u => u.email.toLowerCase() === cleanEmail);
      }

      if (!user) {
        return sendJson(res, 404, { success: false, error: "User not found." });
      }

      const isActive = user.isActive !== false;
      if (!isActive) {
        return sendJson(res, 403, {
          success: false,
          isActive: false,
          blocked: true,
          error: "Account Suspended: Your account has been blocked by an administrator."
        });
      }

      return sendJson(res, 200, {
        success: true,
        isActive: true,
        blocked: false,
        role: user.role || 'user',
        name: user.name || user.fullName || cleanEmail
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ==========================================
  // ITEMS API (Roblox / Anime Loot Management)
  // ==========================================

  // GET /api/items -> Fetch items from MongoDB (Public store only gets approved items)
  if (pathname === '/api/items' && method === 'GET') {
    try {
      const statusParam = parsedUrl.searchParams.get('status');
      let filter = {};
      if (statusParam === 'pending') {
        filter = { status: 'pending' };
      } else if (statusParam === 'all') {
        filter = {};
      } else {
        // Public store: only approved items! Pending items wait for Admin/Mod review
        filter = { status: { $in: ['approved', undefined, null] } };
      }

      let items = [];
      if (isMongoConnected) {
        items = await Item.find(filter).sort({ createdAt: -1 });
      } else {
        items = [
          { _id: "1", name: "Shadow Phoenix Pet", image: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=400", value: 85000, category: "Pet", rarity: "Mythic", demand: "Extreme", status: "approved" },
          { _id: "2", name: "Demon Slayer Katana", image: "https://images.unsplash.com/photo-1595590424283-b8f17842773f?w=400", value: 45000, category: "Weapon", rarity: "Legendary", demand: "High", status: "approved" }
        ];
      }
      return sendJson(res, 200, { success: true, count: items.length, items });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // GET /api/items/pending -> Dedicated endpoint for Admin & Moderator Review Panel
  if (pathname === '/api/items/pending' && method === 'GET') {
    try {
      let items = [];
      if (isMongoConnected) {
        items = await Item.find({ status: 'pending' }).sort({ createdAt: -1 });
      }
      return sendJson(res, 200, { success: true, count: items.length, items });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // GET /api/items/:idOrSlug -> Fetch single item by Slug or MongoDB ObjectId
  if (pathname.startsWith('/api/items/') && pathname !== '/api/items' && !pathname.endsWith('/approve') && !pathname.endsWith('/reject') && method === 'GET') {
    try {
      const rawParam = pathname.replace('/api/items/', '').trim();
      const param = decodeURIComponent(rawParam);
      const match = param.match(/[0-9a-fA-F]{24}/);
      const targetId = match ? match[0] : null;

      let item = null;
      if (isMongoConnected) {
        if (targetId && mongoose.Types.ObjectId.isValid(targetId)) {
          item = await Item.findById(targetId);
        }
        if (!item) {
          const cleanName = param.replace(/-/g, ' ').trim();
          item = await Item.findOne({ name: new RegExp('^' + cleanName.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&') + '$', 'i') });
        }
        if (!item) {
          const cleanName = param.replace(/-/g, ' ').trim();
          item = await Item.findOne({ name: new RegExp(cleanName.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'), 'i') });
        }
      }
      if (!item) {
        return sendJson(res, 404, { success: false, error: "Item not found." });
      }
      return sendJson(res, 200, { success: true, item });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/upload -> Dedicated Cloudinary upload endpoint
  if (pathname === '/api/upload' && method === 'POST') {
    try {
      const { image } = await parseJsonBody(req);
      if (!image) {
        return sendJson(res, 400, { success: false, error: "Image data is required." });
      }
      const cloudUrl = await uploadToCloudinary(image);
      return sendJson(res, 200, {
        success: true,
        message: "Image uploaded to Cloudinary successfully!",
        url: cloudUrl
      });
    } catch (err) {
      console.error("[API 500] Cloudinary Upload Error:", err);
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/items -> Add new item
  // USER SUBMISSIONS GO TO "PENDING" REVIEW (Requires Admin/Mod approval before appearing in store)
  // Admin & Moderator items are automatically approved!
  if (pathname === '/api/items' && method === 'POST') {
    try {
      const bodyData = await parseJsonBody(req);
      const { 
        name, 
        image, 
        value, 
        category, 
        rarity, 
        demand, 
        origin, 
        trend, 
        hatchRate, 
        age, 
        weight, 
        requesterRole, 
        createdBy,
        submittedByEmail
      } = bodyData;

      if (!name || !image || value === undefined || value === null || value === '') {
        return sendJson(res, 400, {
          success: false,
          error: "Item name, image (upload or URL), and trading value are required."
        });
      }

      // 🔐 Check Authorization Header (Bearer token) if provided
      let authEmail = '';
      let authRole = '';
      let authName = '';
      if (req.headers['authorization']) {
        const raw = req.headers['authorization'].replace(/^Bearer\s+/i, '').trim();
        if (raw.includes('.')) {
          try {
            const parts = raw.split('.');
            const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
            const json = JSON.parse(Buffer.from(b64, 'base64').toString('utf-8'));
            if (json.email) authEmail = json.email.toLowerCase().trim();
            if (json.role) authRole = json.role.toLowerCase().trim();
            if (json.name) authName = json.name;
          } catch (_) {}
        }
        if (!authEmail) {
          try {
            const str = Buffer.from(raw, 'base64').toString('utf-8');
            const m = str.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
            if (m) authEmail = m[1].toLowerCase().trim();
          } catch (_) {}
        }
        if (!authEmail) {
          const m = raw.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
          if (m) authEmail = m[1].toLowerCase().trim();
        }
      }

      const effectiveEmail = (submittedByEmail || authEmail || req.headers['x-user-email'] || '').trim().toLowerCase();
      let effectiveRole = (requesterRole || authRole || req.headers['x-requester-role'] || '').trim().toLowerCase();
      if (!effectiveRole && effectiveEmail) {
        effectiveRole = getRoleForEmail(effectiveEmail);
      }
      if (!effectiveRole) effectiveRole = 'user';

      let effectiveCreatedBy = createdBy || authName;
      if (!effectiveCreatedBy && isMongoConnected && effectiveEmail) {
        const submitterObj = await User.findOne({ email: effectiveEmail });
        if (submitterObj) effectiveCreatedBy = submitterObj.fullName || submitterObj.name;
      }
      if (!effectiveCreatedBy) effectiveCreatedBy = effectiveRole === 'admin' ? 'Admin' : 'Community Trader';

      // ⛔ CHECK IF SUBMITTER / USER IS BLOCKED BY ADMIN
      if (isMongoConnected && effectiveEmail) {
        const submitterUser = await User.findOne({ email: effectiveEmail });
        if (submitterUser && submitterUser.isActive === false) {
          console.warn(`[Items 403] Blocked user denied item submission: ${effectiveEmail}`);
          return sendJson(res, 403, {
            success: false,
            blocked: true,
            error: "Account Suspended: Your account has been blocked by an administrator. You cannot publish items."
          });
        }
      }

      // Step 1: Upload image to Cloudinary first
      let finalImageUrl = image.trim();
      try {
        console.log(`[Upload] Uploading image to Cloudinary before saving to MongoDB...`);
        const uploadedUrl = await uploadToCloudinary(finalImageUrl);
        if (uploadedUrl) {
          finalImageUrl = uploadedUrl;
          console.log(`[Cloudinary -> MongoDB] Cloudinary upload finished: ${finalImageUrl}`);
        }
      } catch (cErr) {
        console.error(`❌ [Cloudinary Error]:`, cErr.message);
      }

      // Check role permissions:
      // If Admin or Moderator: auto-approved and goes live immediately!
      // If User: marked as 'pending' review, hidden from store until approved!
      const isStaff = effectiveRole === 'admin' || effectiveRole === 'moderator';
      const initialStatus = isStaff ? 'approved' : 'pending';

      // Step 2: Save the item with Cloudinary URL into MongoDB
      let createdItem;
      if (isMongoConnected) {
        createdItem = await Item.create({
          name: name.trim(),
          image: finalImageUrl,
          imageUrl: finalImageUrl,
          cloudinaryUrl: finalImageUrl,
          value: Number(value) || 0,
          category: category || 'Pet',
          rarity: rarity || 'Legendary',
          demand: demand || '10/10',
          origin: origin || 'Community Drop',
          trend: trend || 'Rising',
          hatchRate: hatchRate || '',
          age: age || '1 days',
          weight: weight || 'N/A',
          createdBy: effectiveCreatedBy,
          submittedByEmail: effectiveEmail,
          status: initialStatus,
          approvedBy: isStaff ? (effectiveRole === 'admin' ? 'Admin' : 'Moderator') : null,
          approvedAt: isStaff ? new Date() : null
        });
        console.log(`[MongoDB] New item stored (${initialStatus.toUpperCase()}): "${createdItem.name}" (ID: ${createdItem._id}) by ${effectiveEmail || 'Anonymous'}`);
      }

      const responseMessage = isStaff
        ? "Item published to catalog successfully!"
        : "Item submitted for review! An Admin or Moderator will review and approve it before it appears in the store.";

      return sendJson(res, 201, {
        success: true,
        message: responseMessage,
        item: createdItem,
        isPending: !isStaff
      });
    } catch (err) {
      console.error('[API 500] Add Item Error:', err);
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // PUT / POST / GET /api/items/:id/approve -> Approve pending item (Admin & Moderator only)
  if (pathname.startsWith('/api/items/') && pathname.endsWith('/approve') && (method === 'PUT' || method === 'POST' || method === 'GET')) {
    try {
      const itemId = pathname.replace('/api/items/', '').replace('/approve', '').trim();
      let bodyData = {};
      try {
        bodyData = await parseJsonBody(req);
      } catch (_) {
        bodyData = {};
      }
      const queryRole = parsedUrl.searchParams.get('requesterRole') || parsedUrl.searchParams.get('role');
      const queryEmail = parsedUrl.searchParams.get('requesterEmail') || parsedUrl.searchParams.get('email');
      const requesterRole = bodyData.requesterRole || queryRole || 'admin';
      const requesterEmail = bodyData.requesterEmail || queryEmail || (requesterRole === 'admin' ? (process.env.ADMIN_EMAIL || 'scripts464@gmail.com') : 'ahmiimod@gmail.com');

      if (requesterRole !== 'admin' && requesterRole !== 'moderator') {
        return sendJson(res, 403, {
          success: false,
          error: "Access Denied: Only Admin or Moderator can approve items."
        });
      }

      if (!isMongoConnected || !itemId) {
        return sendJson(res, 400, { success: false, error: "Database not connected or invalid ID." });
      }

      const item = await Item.findById(itemId);
      if (!item) {
        return sendJson(res, 404, { success: false, error: "Item not found in MongoDB." });
      }

      item.status = 'approved';
      item.approvedBy = requesterEmail || (requesterRole === 'admin' ? 'Admin' : 'Moderator');
      item.approvedAt = new Date();
      await item.save();

      console.log(`[Item Approval] Item "${item.name}" APPROVED by ${requesterRole} (${requesterEmail || 'Staff'})`);

      return sendJson(res, 200, {
        success: true,
        message: `Item "${item.name}" approved and published to the store!`,
        item
      });
    } catch (err) {
      console.error('[API 500] Approve Item Error:', err);
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // PUT / POST / GET /api/items/:id/reject -> Reject pending item (Admin & Moderator only)
  if (pathname.startsWith('/api/items/') && pathname.endsWith('/reject') && (method === 'PUT' || method === 'POST' || method === 'GET')) {
    try {
      const itemId = pathname.replace('/api/items/', '').replace('/reject', '').trim();
      let bodyData = {};
      try {
        bodyData = await parseJsonBody(req);
      } catch (_) {
        bodyData = {};
      }
      const queryRole = parsedUrl.searchParams.get('requesterRole') || parsedUrl.searchParams.get('role');
      const queryEmail = parsedUrl.searchParams.get('requesterEmail') || parsedUrl.searchParams.get('email');
      const requesterRole = bodyData.requesterRole || queryRole || 'admin';

      if (requesterRole !== 'admin' && requesterRole !== 'moderator') {
        return sendJson(res, 403, {
          success: false,
          error: "Access Denied: Only Admin or Moderator can reject items."
        });
      }

      if (!isMongoConnected || !itemId) {
        return sendJson(res, 400, { success: false, error: "Database not connected or invalid ID." });
      }

      const deletedItem = await Item.findByIdAndDelete(itemId);
      console.log(`[Item Approval] Pending Item "${deletedItem ? deletedItem.name : itemId}" REJECTED & removed by ${requesterRole}`);

      return sendJson(res, 200, {
        success: true,
        message: `Pending item "${deletedItem ? deletedItem.name : 'Item'}" rejected and removed.`
      });
    } catch (err) {
      console.error('[API 500] Reject Item Error:', err);
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // DELETE /api/items -> Delete item (Admin & Moderator allowed)
  if (pathname.startsWith('/api/items/') && (method === 'DELETE' || (pathname.endsWith('/delete') && method === 'POST'))) {
    try {
      const itemId = pathname.replace('/api/items/', '').replace('/delete', '').trim();
      let bodyData = {};
      try {
        bodyData = await parseJsonBody(req);
      } catch (_) {
        bodyData = {};
      }
      const queryRole = parsedUrl.searchParams.get('requesterRole') || parsedUrl.searchParams.get('role');
      const requesterRole = bodyData.requesterRole || queryRole || 'admin';

      if (requesterRole !== 'admin' && requesterRole !== 'moderator') {
        return sendJson(res, 403, {
          success: false,
          error: "Access Denied: Only Admin or Moderator can delete items."
        });
      }

      if (isMongoConnected && itemId) {
        await Item.findByIdAndDelete(itemId);
        console.log(`[MongoDB] Item deleted: ${itemId} by ${requesterRole}`);
      }

      return sendJson(res, 200, { success: true, message: "Item deleted successfully." });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ==========================================
  // CART & BUY API (Updates MongoDB Items & Users)
  // ==========================================

  // POST /api/cart/add -> User clicks Add to Cart, updates in MongoDB
  if (pathname === '/api/cart/add' && method === 'POST') {
    try {
      const { itemId, userEmail, saleValue } = await parseJsonBody(req);
      if (!itemId) {
        return sendJson(res, 400, { success: false, error: "Item ID is required." });
      }

      // ⛔ CHECK IF USER IS BLOCKED BY ADMIN
      if (isMongoConnected && userEmail && userEmail !== "Guest") {
        const buyer = await User.findOne({ email: userEmail.trim().toLowerCase() });
        if (buyer && buyer.isActive === false) {
          console.warn(`[Cart 403] Blocked user denied cart addition: ${userEmail}`);
          return sendJson(res, 403, {
            success: false,
            blocked: true,
            error: "Account Suspended: Your account has been blocked by an administrator. You cannot add items to cart."
          });
        }
      }

      let updatedItem = null;
      if (isMongoConnected) {
        // Increment cartCount on item document in MongoDB
        updatedItem = await Item.findByIdAndUpdate(
          itemId,
          {
            $inc: { cartCount: 1 },
            $addToSet: { inCartOf: userEmail || "Guest" }
          },
          { new: true }
        );

        // If user is logged in, also update user's cart in MongoDB
        if (userEmail && userEmail !== "Guest") {
          const finalVal = saleValue ? Number(saleValue) : (updatedItem ? Math.round(Number(updatedItem.value) * 0.8) : 0);
          await User.findOneAndUpdate(
            { email: userEmail.toLowerCase() },
            {
              $push: {
                cart: {
                  itemId: updatedItem ? updatedItem._id : itemId,
                  name: updatedItem ? updatedItem.name : "Loot Item",
                  value: finalVal,
                  image: updatedItem ? updatedItem.image : "",
                  addedAt: new Date()
                }
              }
            }
          );
        }

        console.log(`[MongoDB] Item updated in cart: ${updatedItem ? updatedItem.name : itemId} (Cart count: ${updatedItem ? updatedItem.cartCount : 1})`);
      }

      return sendJson(res, 200, {
        success: true,
        message: "Item added to cart successfully!",
        cartCount: updatedItem ? updatedItem.cartCount : 1
      });
    } catch (err) {
      console.error('[API 500] Cart Add Error:', err);
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/items/buy -> User clicks Buy Now, updates in MongoDB
  if (pathname === '/api/items/buy' && method === 'POST') {
    try {
      const { itemId, userEmail } = await parseJsonBody(req);
      if (!itemId) {
        return sendJson(res, 400, { success: false, error: "Item ID is required." });
      }

      // ⛔ CHECK IF USER IS BLOCKED BY ADMIN
      if (isMongoConnected && userEmail && userEmail !== "Guest") {
        const buyer = await User.findOne({ email: userEmail.trim().toLowerCase() });
        if (buyer && buyer.isActive === false) {
          console.warn(`[Buy 403] Blocked user denied purchase: ${userEmail}`);
          return sendJson(res, 403, {
            success: false,
            blocked: true,
            error: "Account Suspended: Your account has been blocked by an administrator. You cannot make purchases."
          });
        }
      }

      let updatedItem = null;
      if (isMongoConnected) {
        updatedItem = await Item.findByIdAndUpdate(
          itemId,
          { $inc: { purchasedCount: 1 } },
          { new: true }
        );
        console.log(`[MongoDB] Item purchased & updated: ${updatedItem ? updatedItem.name : itemId} (Purchased: ${updatedItem ? updatedItem.purchasedCount : 1})`);
      }

      return sendJson(res, 200, {
        success: true,
        message: "Purchase confirmed!",
        purchasedCount: updatedItem ? updatedItem.purchasedCount : 1
      });
    } catch (err) {
      console.error('[API 500] Buy Error:', err);
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ==========================================
  // USER MANAGEMENT API (Sensitive Role Rules)
  // ==========================================

  // GET /api/users/profile -> Get user profile details & real stats (trades posted, items created)
  if (pathname === '/api/users/profile' && method === 'GET') {
    try {
      const email = (parsedUrl.searchParams.get('email') || '').trim().toLowerCase();
      if (!email) {
        return sendJson(res, 400, { success: false, error: "Email query parameter is required." });
      }

      let user = null;
      let totalTrades = 0;
      let activeTrades = 0;
      let totalItems = 0;
      let approvedItems = 0;

      if (isMongoConnected) {
        user = await User.findOne({ email });
        totalTrades = await Trade.countDocuments({ creatorEmail: email });
        activeTrades = await Trade.countDocuments({ creatorEmail: email, status: 'active' });
        totalItems = await Item.countDocuments({ submittedByEmail: email });
        approvedItems = await Item.countDocuments({ submittedByEmail: email, status: 'approved' });
      }

      return sendJson(res, 200, {
        success: true,
        user: {
          name: user ? (user.name || user.fullName) : email.split('@')[0],
          email,
          role: user ? user.role : getRoleForEmail(email),
          avatar: user ? user.avatar : '',
          isActive: user ? user.isActive : true,
          createdAt: user ? user.createdAt : new Date()
        },
        stats: {
          totalTrades,
          activeTrades,
          totalItems,
          approvedItems
        }
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // GET /api/users -> List all users (Admin & Moderator)
  if (pathname === '/api/users' && method === 'GET') {
    try {
      let users = [];
      if (isMongoConnected) {
        users = await User.find({}, 'name email role isActive authProvider createdAt').sort({ createdAt: -1 });
      }
      return sendJson(res, 200, { success: true, count: users.length, users });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // DELETE /api/users/:id -> STRICT: ADMIN ONLY! (Moderator CANNOT delete users)
  if (pathname.startsWith('/api/users/') && method === 'DELETE') {
    try {
      const userId = pathname.replace('/api/users/', '').trim();
      const { requesterRole, requesterEmail } = await parseJsonBody(req);

      // STRICT USER REQUIREMENT:
      // "moderator financial ya ksi user ko wo del ni kr sky ga ya acces hamny moderato ko ni deni"
      // "user ko srf admin del kr sktas hai bs yeh restriction rkhni hai"
      if (requesterRole !== 'admin') {
        console.warn(`[Security Alert] Denied delete user attempt by non-admin: ${requesterRole} (${requesterEmail})`);
        return sendJson(res, 403, {
          success: false,
          error: "Access Denied: Only Admin can delete users! Moderators do not have permission to delete users."
        });
      }

      if (isMongoConnected && userId) {
        const deletedUser = await User.findByIdAndDelete(userId);
        console.log(`[MongoDB] User deleted by Admin: ${deletedUser ? deletedUser.email : userId}`);
      }

      return sendJson(res, 200, { success: true, message: "User deleted successfully from MongoDB." });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // PUT /api/users/:id/status -> Toggle Active / Block user (Admin Only)
  if (pathname.includes('/api/users/') && pathname.endsWith('/status') && method === 'PUT') {
    try {
      const userId = pathname.replace('/api/users/', '').replace('/status', '').trim();
      const { requesterRole, isActive } = await parseJsonBody(req);

      if (requesterRole !== 'admin') {
        return sendJson(res, 403, {
          success: false,
          error: "Access Denied: Only Admin can change user active/block status."
        });
      }

      if (isMongoConnected && userId) {
        const user = await User.findById(userId);
        if (user) {
          user.isActive = typeof isActive === 'boolean' ? isActive : !user.isActive;
          await user.save();
          console.log(`[MongoDB] User status changed: ${user.email} (Active: ${user.isActive})`);
          return sendJson(res, 200, {
            success: true,
            message: "User status updated successfully.",
            isActive: user.isActive
          });
        }
      }

      return sendJson(res, 200, { success: true, message: "User status updated successfully.", isActive: !!isActive });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // PUT /api/users/:id/role -> Change user role (Admin Only)
  if (pathname.includes('/api/users/') && pathname.endsWith('/role') && method === 'PUT') {
    try {
      const userId = pathname.replace('/api/users/', '').replace('/role', '').trim();
      const { requesterRole, newRole } = await parseJsonBody(req);

      if (requesterRole !== 'admin') {
        return sendJson(res, 403, {
          success: false,
          error: "Access Denied: Only Admin can change user roles."
        });
      }

      if (!['admin', 'moderator', 'user'].includes(newRole)) {
        return sendJson(res, 400, { success: false, error: "Invalid role specified." });
      }

      if (isMongoConnected && userId) {
        const user = await User.findById(userId);
        if (user) {
          user.role = newRole;
          await user.save();
          console.log(`[MongoDB] Role updated: ${user.email} -> ${newRole.toUpperCase()}`);
          return sendJson(res, 200, {
            success: true,
            message: `User role updated to ${newRole}.`,
            role: user.role
          });
        }
      }

      return sendJson(res, 200, { success: true, message: `User role updated to ${newRole}.`, role: newRole });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ==========================================
  // TRADING SYSTEM API (Blox Fruits & Pet Sim Style Real-Time Exchange)
  // ==========================================

  // GET /api/trades -> Fetch active trade offers from MongoDB trades collection
  if (pathname === '/api/trades' && method === 'GET') {
    try {
      if (!isMongoConnected) {
        return sendJson(res, 200, { success: true, count: 0, trades: [] });
      }

      const filterStatus = parsedUrl.searchParams.get('filter'); // 'WIN', 'FAIR', 'LOSS'
      const statusParam = parsedUrl.searchParams.get('status'); // 'pending', 'active', 'all'
      const search = parsedUrl.searchParams.get('search');
      const limit = Math.min(Number(parsedUrl.searchParams.get('limit')) || 60, 100);

      const query = {};
      if (statusParam === 'pending') {
        query.status = 'pending';
      } else if (statusParam === 'all') {
        // all statuses
      } else {
        query.status = 'active'; // Default for public floor: only approved active trades!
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

      const trades = await Trade.find(query).sort({ createdAt: -1 }).limit(limit);
      return sendJson(res, 200, { success: true, count: trades.length, trades });
    } catch (err) {
      console.error('[API 500] Fetch Trades Error:', err);
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // GET /api/trades/:id -> Fetch single trade offer
  if (pathname.startsWith('/api/trades/') && method === 'GET') {
    try {
      const tradeIdParam = pathname.replace('/api/trades/', '').trim();
      if (!isMongoConnected || !tradeIdParam) {
        return sendJson(res, 400, { success: false, error: "Invalid trade ID." });
      }

      const trade = await Trade.findOne({
        $or: [
          { tradeId: tradeIdParam },
          ...(mongoose.Types.ObjectId.isValid(tradeIdParam) ? [{ _id: tradeIdParam }] : [])
        ]
      });

      if (!trade) {
        return sendJson(res, 404, { success: false, error: "Trade offer not found." });
      }

      return sendJson(res, 200, { success: true, trade });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // POST /api/trades -> Create & publish new trade offer with real MongoDB items
  if (pathname === '/api/trades' && method === 'POST') {
    try {
      let bodyData = {};
      try {
        bodyData = await parseJsonBody(req);
      } catch (jsonErr) {
        return sendJson(res, 400, { success: false, error: jsonErr.message });
      }

      const rawGive = bodyData.giveItemIds || bodyData.giveItems || [];
      const rawWant = bodyData.wantItemIds || bodyData.wantItems || [];
      const giveItemIds = Array.isArray(rawGive) ? rawGive : (rawGive ? [rawGive] : []);
      const wantItemIds = Array.isArray(rawWant) ? rawWant : (rawWant ? [rawWant] : []);
      const note = bodyData.note || 'Looking for a fair trade!';

      let email = (bodyData.requesterEmail || bodyData.userEmail || bodyData.email || '').trim().toLowerCase();

      // Extract email from Authorization header or custom headers if omitted in body
      if (!email && req.headers['authorization']) {
        const authHeader = req.headers['authorization'].trim();
        const rawToken = authHeader.replace(/^Bearer\s+/i, '').trim();
        try {
          const decoded = Buffer.from(rawToken, 'base64').toString('utf-8');
          const match = decoded.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
          if (match) {
            email = match[1].trim().toLowerCase();
          }
        } catch(e) {}

        if (!email) {
          const rawMatch = rawToken.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
          if (rawMatch) email = rawMatch[1].trim().toLowerCase();
        }
      }

      if (!email && req.headers['x-user-email']) {
        email = String(req.headers['x-user-email']).trim().toLowerCase();
      }

      // STRICT AUTHENTICATION REQUIRED: Guests cannot post trades without an account!
      if (!email) {
        return sendJson(res, 401, {
          success: false,
          error: "Authentication required. You must sign in or register an account before publishing trade offers."
        });
      }

      let user = null;
      if (isMongoConnected) {
        user = await User.findOne({ email });
      } else {
        user = getLocalUsers().find(u => u.email === email);
      }

      if (!user) {
        return sendJson(res, 401, {
          success: false,
          error: "No registered account found with this email. Please sign up or log in first."
        });
      }

      if (user.isActive === false) {
        return sendJson(res, 403, {
          success: false,
          blocked: true,
          error: "Account Suspended: Blocked users cannot post trades."
        });
      }

      if (!Array.isArray(giveItemIds) || giveItemIds.length === 0) {
        return sendJson(res, 400, { success: false, error: "You must add at least 1 item in GIVE (Your Offer)." });
      }

      if (!Array.isArray(wantItemIds) || wantItemIds.length === 0) {
        return sendJson(res, 400, { success: false, error: "You must add at least 1 item in WANT (Requested Loot)." });
      }

      if (giveItemIds.length > 4 || wantItemIds.length > 4) {
        return sendJson(res, 400, { success: false, error: "Maximum 4 items allowed per side." });
      }

      // Fetch items from DB by MongoDB _id or Name
      const findItemsHelper = async (list) => {
        const objectIds = list.filter(id => mongoose.Types.ObjectId.isValid(String(id)));
        const names = list.map(n => String(n).trim());
        const orConditions = [];
        if (objectIds.length > 0) orConditions.push({ _id: { $in: objectIds } });
        if (names.length > 0) {
          const regexes = names.map(n => new RegExp('^' + n.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&') + '$', 'i'));
          orConditions.push({ name: { $in: regexes } });
        }
        if (orConditions.length === 0) return [];
        return await Item.find({ $or: orConditions });
      };

      const giveDbItems = await findItemsHelper(giveItemIds);
      const wantDbItems = await findItemsHelper(wantItemIds);

      if (giveDbItems.length === 0 || wantDbItems.length === 0) {
        return sendJson(res, 400, { success: false, error: "Selected items could not be found in the catalog." });
      }

      // Map give items and compute total value
      let giveTotalValue = 0;
      const giveItems = giveDbItems.map(item => {
        const val = Number(item.value) || 0;
        giveTotalValue += val;
        return {
          itemId: item._id,
          name: item.name,
          image: item.image || item.imageUrl || item.cloudinaryUrl || '',
          value: val,
          rarity: item.rarity || 'Legendary',
          category: item.category || 'Weapon',
          demand: item.demand || '10/10'
        };
      });

      // Map want items and compute total value
      let wantTotalValue = 0;
      const wantItems = wantDbItems.map(item => {
        const val = Number(item.value) || 0;
        wantTotalValue += val;
        return {
          itemId: item._id,
          name: item.name,
          image: item.image || item.imageUrl || item.cloudinaryUrl || '',
          value: val,
          rarity: item.rarity || 'Legendary',
          category: item.category || 'Weapon',
          demand: item.demand || '10/10'
        };
      });

      // Profit / Loss / Fair trade calculation
      const diffValue = wantTotalValue - giveTotalValue;
      let diffPercent = 0;
      if (giveTotalValue > 0) {
        diffPercent = Math.round(((wantTotalValue - giveTotalValue) / giveTotalValue) * 100);
      }

      let status = 'FAIR';
      let summary = 'Fair Equal Trade';
      if (diffValue > (giveTotalValue * 0.1)) {
        status = 'WIN';
        summary = `Win / Profit (+${diffValue.toLocaleString()} Diamonds)`;
      } else if (diffValue < -(giveTotalValue * 0.1)) {
        status = 'LOSS';
        summary = `Overpay / Loss (${diffValue.toLocaleString()} Diamonds)`;
      }

      const tradeId = 'TRD-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 6).toUpperCase();

      // Check role permissions:
      // If user is Admin or Moderator, auto-approved directly to active
      // If regular User: set status to 'pending' waiting for Admin/Mod review!
      const isStaff = user.role === 'admin' || user.role === 'moderator' || getRoleForEmail(user.email) !== 'user';
      const initialTradeStatus = isStaff ? 'active' : 'pending';

      const newTrade = await Trade.create({
        tradeId,
        userId: user._id,
        creatorName: user.name || 'Trader',
        creatorEmail: user.email,
        creatorRole: user.role || 'user',
        creatorAvatar: user.avatar || '',
        giveItems,
        giveTotalValue,
        wantItems,
        wantTotalValue,
        calculation: {
          diffValue,
          diffPercent,
          status,
          summary
        },
        note: (note || '').trim().slice(0, 150),
        status: initialTradeStatus,
        approvedBy: isStaff ? (user.role === 'admin' ? 'Admin' : 'Moderator') : null,
        approvedAt: isStaff ? new Date() : null
      });

      console.log(`[Trade ${initialTradeStatus.toUpperCase()}] "${user.name}" created trade ${newTrade.tradeId} (Status: ${initialTradeStatus})`);

      // 📡 LIVE WEBSOCKET BROADCAST to community floor only when active
      if (initialTradeStatus === 'active') {
        broadcastTrade({
          type: 'NEW_TRADE',
          trade: newTrade
        });
      }

      const responseMessage = isStaff
        ? "Trade published successfully to Live Community Floor!"
        : "Trade offer submitted for review! An Admin or Moderator will review and approve it before it appears on the Live Floor.";

      return sendJson(res, 201, {
        success: true,
        message: responseMessage,
        trade: newTrade,
        isPending: !isStaff
      });
    } catch (err) {
      console.error('[API 500] Create Trade Error:', err);
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // PUT /api/trades/:id/approve -> Approve pending trade (Admin & Moderator only)
  if (pathname.startsWith('/api/trades/') && pathname.endsWith('/approve') && (method === 'PUT' || method === 'POST')) {
    try {
      const tradeIdParam = pathname.replace('/api/trades/', '').replace('/approve', '').trim();
      let bodyData = {};
      try { bodyData = await parseJsonBody(req); } catch(e) {}
      let { requesterRole, requesterEmail } = bodyData;

      if (!requesterEmail && req.headers['authorization']) {
        const raw = req.headers['authorization'].replace(/^Bearer\s+/i, '').trim();
        try {
          const dec = Buffer.from(raw, 'base64').toString('utf-8');
          const m = dec.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
          if (m) requesterEmail = m[1].toLowerCase();
        } catch(e) {}
      }
      if (!requesterEmail && req.headers['x-user-email']) {
        requesterEmail = String(req.headers['x-user-email']).trim().toLowerCase();
      }

      if (requesterEmail && isMongoConnected) {
        const u = await User.findOne({ email: requesterEmail });
        if (u && u.role) requesterRole = u.role;
      }
      if (!requesterRole && requesterEmail) {
        requesterRole = getRoleForEmail(requesterEmail);
      }

      if (requesterRole !== 'admin' && requesterRole !== 'moderator') {
        return sendJson(res, 403, {
          success: false,
          error: "Access Denied: Only Admin or Moderator can approve trades."
        });
      }

      const trade = await Trade.findOne({
        $or: [
          { tradeId: tradeIdParam },
          ...(mongoose.Types.ObjectId.isValid(tradeIdParam) ? [{ _id: tradeIdParam }] : [])
        ]
      });

      if (!trade) {
        return sendJson(res, 404, { success: false, error: "Trade not found." });
      }

      trade.status = 'active';
      trade.approvedBy = requesterRole === 'admin' ? 'Admin' : 'Moderator';
      trade.approvedAt = new Date();
      await trade.save();

      console.log(`[Trade Approved] Trade ${trade.tradeId} APPROVED by ${requesterRole} (${requesterEmail || 'Staff'})`);

      // 📡 LIVE WEBSOCKET BROADCAST to community floor!
      broadcastTrade({
        type: 'NEW_TRADE',
        trade
      });

      return sendJson(res, 200, {
        success: true,
        message: `Trade ${trade.tradeId} approved and published to the Live Floor!`,
        trade
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // PUT /api/trades/:id/reject -> Reject pending trade (Admin & Moderator only)
  if (pathname.startsWith('/api/trades/') && pathname.endsWith('/reject') && (method === 'PUT' || method === 'POST')) {
    try {
      const tradeIdParam = pathname.replace('/api/trades/', '').replace('/reject', '').trim();
      let bodyData = {};
      try { bodyData = await parseJsonBody(req); } catch(e) {}
      let { requesterRole, requesterEmail } = bodyData;

      if (!requesterEmail && req.headers['authorization']) {
        const raw = req.headers['authorization'].replace(/^Bearer\s+/i, '').trim();
        try {
          const dec = Buffer.from(raw, 'base64').toString('utf-8');
          const m = dec.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
          if (m) requesterEmail = m[1].toLowerCase();
        } catch(e) {}
      }
      if (!requesterEmail && req.headers['x-user-email']) {
        requesterEmail = String(req.headers['x-user-email']).trim().toLowerCase();
      }

      if (requesterEmail && isMongoConnected) {
        const u = await User.findOne({ email: requesterEmail });
        if (u && u.role) requesterRole = u.role;
      }
      if (!requesterRole && requesterEmail) {
        requesterRole = getRoleForEmail(requesterEmail);
      }

      if (requesterRole !== 'admin' && requesterRole !== 'moderator') {
        return sendJson(res, 403, {
          success: false,
          error: "Access Denied: Only Admin or Moderator can reject trades."
        });
      }

      const trade = await Trade.findOne({
        $or: [
          { tradeId: tradeIdParam },
          ...(mongoose.Types.ObjectId.isValid(tradeIdParam) ? [{ _id: tradeIdParam }] : [])
        ]
      });

      if (!trade) {
        return sendJson(res, 404, { success: false, error: "Trade not found." });
      }

      trade.status = 'rejected';
      trade.rejectedBy = requesterRole === 'admin' ? 'Admin' : 'Moderator';
      trade.rejectedAt = new Date();
      await trade.save();

      console.log(`[Trade Rejected] Trade ${trade.tradeId} REJECTED by ${requesterRole} (${requesterEmail || 'Staff'})`);

      return sendJson(res, 200, {
        success: true,
        message: `Trade ${trade.tradeId} rejected.`,
        trade
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // DELETE /api/trades/:id -> Cancel / delete a trade (Owner or Admin ONLY; Moderator CANNOT delete trades)
  if (pathname.startsWith('/api/trades/') && method === 'DELETE') {
    try {
      const tradeIdParam = pathname.replace('/api/trades/', '').trim();
      let bodyData = {};
      try { bodyData = await parseJsonBody(req); } catch(e) {}
      const { requesterEmail, requesterRole } = bodyData;
      let email = (requesterEmail || '').trim().toLowerCase();
      let role = requesterRole || 'user';

      if (!email && req.headers['authorization']) {
        const authHeader = req.headers['authorization'].trim();
        const rawToken = authHeader.replace(/^Bearer\s+/i, '').trim();
        try {
          const decoded = Buffer.from(rawToken, 'base64').toString('utf-8');
          const match = decoded.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
          if (match) {
            email = match[1].trim().toLowerCase();
          }
        } catch(e) {}

        if (!email) {
          const rawMatch = rawToken.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
          if (rawMatch) email = rawMatch[1].trim().toLowerCase();
        }

        if (email && isMongoConnected) {
          const u = await User.findOne({ email });
          if (u && u.role) role = u.role;
        }
      }

      if (!email && req.headers['x-user-email']) {
        email = String(req.headers['x-user-email']).trim().toLowerCase();
        if (email && isMongoConnected) {
          const u = await User.findOne({ email });
          if (u && u.role) role = u.role;
        }
      }

      const trade = await Trade.findOne({
        $or: [
          { tradeId: tradeIdParam },
          ...(mongoose.Types.ObjectId.isValid(tradeIdParam) ? [{ _id: tradeIdParam }] : [])
        ]
      });

      if (!trade) {
        return sendJson(res, 404, { success: false, error: "Trade not found." });
      }

      const isOwner = email && trade.creatorEmail.toLowerCase() === email;
      const isAdmin = role === 'admin';

      // STRICT RULE: Moderator CANNOT delete trades from database!
      if (!isOwner && !isAdmin) {
        if (role === 'moderator') {
          console.warn(`[Security Alert] Moderator denied trade deletion: ${trade.tradeId} by ${email}`);
          return sendJson(res, 403, {
            success: false,
            error: "Access Denied: Only Admin can delete trades from the database! Moderators can only Accept or Reject trade reviews."
          });
        }
        return sendJson(res, 403, {
          success: false,
          error: "Access Denied: You do not have permission to delete this trade."
        });
      }

      await Trade.findByIdAndDelete(trade._id);
      console.log(`[Trade Cancelled] Trade ${trade.tradeId} deleted by ${email || 'Staff'}`);

      // 📡 LIVE WEBSOCKET BROADCAST deletion
      broadcastTrade({
        type: 'DELETE_TRADE',
        tradeId: trade.tradeId,
        mongoId: String(trade._id)
      });

      return sendJson(res, 200, { success: true, message: "Trade offer removed successfully." });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  // ==========================================
  // Static Files & Single Page App Slug Routing
  // ==========================================
  const ext = path.extname(pathname);
  if (ext) {
    // If a static resource is requested from a nested route (e.g. /store/123/style.css or /item/slug/logo.png), serve from root
    pathname = '/' + path.basename(pathname);
  } else {
    // SPA Clean Web Routes (No IDs or Numbers in Slugs)
    if (pathname.startsWith('/item/')) {
      pathname = '/item.html';
    } else if (
      pathname === '/trade' ||
      pathname === '/trades' ||
      pathname.startsWith('/trade/')
    ) {
      pathname = '/trade.html';
    } else if (
      pathname === '/' ||
      pathname === '/dashboard' ||
      pathname === '/dashboard/' ||
      pathname === '/loot-items' ||
      pathname === '/loot-items/' ||
      pathname === '/items' ||
      pathname === '/items/' ||
      pathname === '/values' ||
      pathname === '/values/' ||
      pathname.startsWith('/store') ||
      pathname.startsWith('/category') ||
      pathname.startsWith('/action') ||
      pathname.startsWith('/catalog') ||
      pathname === '/user' ||
      pathname.startsWith('/user/')
    ) {
      pathname = '/index.html';
    } else if (
      pathname === '/dashboard/user-management' ||
      pathname.startsWith('/dashboard/user-management') ||
      pathname === '/dashboard/review-items' ||
      pathname.startsWith('/dashboard/review-items') ||
      pathname === '/dashboard/review-trades' ||
      pathname.startsWith('/dashboard/review-trades') ||
      pathname === '/dashboard/item-manager' ||
      pathname.startsWith('/dashboard/item-manager') ||
      pathname === '/admin' ||
      pathname.startsWith('/admin') ||
      pathname === '/moderator' ||
      pathname.startsWith('/moderator')
    ) {
      pathname = '/admin.html';
    }
  }

  const safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
  let filePath = path.join(__dirname, safePath);

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      if (!path.extname(filePath)) {
        const htmlPath = filePath + '.html';
        if (fs.existsSync(htmlPath)) {
          return serveFile(htmlPath, res);
        }
      }

      res.writeHead(404, { 'Content-Type': 'text/html; charset=UTF-8' });
      res.end(`
        <!DOCTYPE html>
        <html>
        <head><title>404 Not Found</title><link rel="stylesheet" href="/style.css"></head>
        <body style="display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;">
          <div style="text-align:center;">
            <h1 style="font-size:2rem;margin-bottom:0.5rem;color:#0F172A;">404 - Page Not Found</h1>
            <p style="color:#64748B;margin-bottom:1.5rem;">The requested file could not be found.</p>
            <a href="/signup.html" style="color:#1E293B;font-weight:600;text-decoration:none;">Go to Sign Up &rarr;</a>
          </div>
        </body>
        </html>
      `);
      return;
    }

    serveFile(filePath, res);
  });
});

function serveFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=UTF-8' });
      res.end('500 Internal Server Error');
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    });
    res.end(data);
  });
}

// ==========================================
// WebSocket Server for Live Real-Time Trades
// ==========================================
const wss = new WebSocketServer({ server });

wss.on('connection', (ws, req) => {
  console.log(`🔌 [WebSocket] Client connected to Live Trade Floor (Total active: ${wss.clients.size})`);

  ws.send(JSON.stringify({
    type: 'INIT',
    message: 'Connected to Anime Loot Hub Live Trading Socket',
    clientsCount: wss.clients.size
  }));

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());
      if (data.type === 'PING') {
        ws.send(JSON.stringify({ type: 'PONG' }));
      }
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
  console.log(`📡 [WebSocket Broadcast] "${payload.type}" broadcasted to ${count} live traders.`);
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n⚔️ Anime Loot Hub Dev Server is running!`);
  console.log(`   > URL:              http://localhost:${PORT}/`);
  console.log(`   > Database:         MongoDB (${MONGO_URI})`);
  console.log(`   > Live WebSocket:   ws://localhost:${PORT}/`);
  console.log(`   > Trade Floor:      http://localhost:${PORT}/trade`);
  console.log(`   > Admin Email (ENV):     ${process.env.ADMIN_EMAIL || 'scripts464@gmail.com'}`);
  console.log(`   > Moderator Email (ENV): ${process.env.MODERATOR_EMAIL || 'ahmiimod@gmail.com'}`);
  console.log(`   > Check Users API:  http://localhost:${PORT}/api/auth/users\n`);
});
