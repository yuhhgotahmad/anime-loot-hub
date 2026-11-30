# Anime Loot Hub - New PC Setup Guide

Follow these steps on your new PC to get the exact website and database running:

## 1. Install Prerequisites
- **Node.js** (v20+ recommended)
- **MongoDB Community Server** (running on `127.0.0.1:27017`)
- **Git**

## 2. Clone Repository & Install Dependencies
```bash
git clone https://github.com/yuhhgotahmad/anime-loot-hub.git
cd anime-loot-hub
npm install
```

*(If using the `backend/` or `frontend/` sub-apps separately, also run `npm install` inside those folders.)*

## 3. Configure Environment Variables (`.env`)
Copy your `.env` file from your old PC into the project root (`anime-loot-hub/.env`), or copy `.env.example` to `.env` and fill in your Cloudinary / Google credentials.

## 4. Restore MongoDB Database (`user_crud_db`)
All users, items, trades, notes, and files from your old PC are backed up in `db_backup/`. Run:
```bash
node db_backup/restore_db.js
```

## 5. Start the Server
```bash
npm run dev
```
Open `http://localhost:3000/` in your browser.
