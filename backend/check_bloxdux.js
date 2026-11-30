import mongoose from 'mongoose';

await mongoose.connect('mongodb://127.0.0.1:27017/user_crud_db');
const users = await mongoose.connection.db.collection('users').find({ email: /bloxdux/i }).toArray();
console.log('Bloxdux user:', users.map(u => ({ id: u._id, name: u.name, email: u.email, role: u.role, isActive: u.isActive })));
process.exit(0);
