import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const { EJSON } = mongoose.mongo.BSON;

// Load .env if present
const rootEnvPath = path.resolve(__dirname, '..', '.env');
if (fs.existsSync(rootEnvPath)) {
  for (const line of fs.readFileSync(rootEnvPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx > 0) {
      const k = trimmed.slice(0, idx).trim();
      const v = trimmed.slice(idx + 1).trim();
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/user_crud_db';

/**
 * Restore all exported MongoDB EJSON collections from db_backup/*.json into MONGO_URI.
 */
async function restore() {
  console.log('Connecting to MongoDB:', MONGO_URI);
  await mongoose.connect(MONGO_URI);
  const db = mongoose.connection.db;

  const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.json'));
  for (const file of files) {
    const colName = path.basename(file, '.json');
    const raw = fs.readFileSync(path.join(__dirname, file), 'utf8');
    const docs = EJSON.parse(raw);

    if (!Array.isArray(docs) || docs.length === 0) {
      console.log(`- Skipped ${colName} (0 documents)`);
      continue;
    }

    const col = db.collection(colName);
    await col.deleteMany({});
    await col.insertMany(docs);
    console.log(`- Restored ${colName}: ${docs.length} documents`);
  }

  await mongoose.disconnect();
  console.log('Database restore completed successfully!');
}

restore().catch(err => {
  console.error('Restore failed:', err);
  process.exit(1);
});
